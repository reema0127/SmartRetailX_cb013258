const express = require('express');
const AWSXRay = require('aws-xray-sdk');
const Opossum = require('opossum');
const { SQSClient, ReceiveMessageCommand, DeleteMessageCommand } = require('@aws-sdk/client-sqs');
const { SESClient, SendEmailCommand } = require('@aws-sdk/client-ses');

const nodemailer = require('nodemailer');

const app = express();
const PORT = process.env.PORT || 9000;
const QUEUE_URL = process.env.SQS_NOTIFICATION_QUEUE_URL || 'http://localhost:4566/000000000000/smartretailx-notification-queue';
const POLL_INTERVAL_MS = 5000;

// AWS SES Configuration
const SES_SENDER_EMAIL = process.env.SES_SENDER_EMAIL || 'reemamohamed8761@gmail.com';
const SES_REGION = process.env.AWS_REGION || 'ap-south-1';

// SMTP Configuration
const SMTP_HOST = process.env.SMTP_HOST || 'smtp.gmail.com';
const SMTP_PORT = parseInt(process.env.SMTP_PORT || '587', 10);
const SMTP_USER = process.env.SMTP_USER || process.env.SES_SENDER_EMAIL || 'reemamohamed8761@gmail.com';
const SMTP_PASSWORD = process.env.SMTP_PASSWORD || '';
const SMTP_FROM_EMAIL = process.env.SMTP_FROM_EMAIL || SES_SENDER_EMAIL;

let smtpTransporter = null;
if (SMTP_USER && SMTP_PASSWORD) {
  smtpTransporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASSWORD,
    },
  });
}

const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');

// Enable AWS X-Ray Express segment wrapper
app.use(AWSXRay.express.openSegment('notification-service'));
app.use(express.json());

const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'SmartRetailX Notification Service API',
      version: '1.0.0',
      description: 'Notification Microservice for SmartRetailX'
    },
    servers: [
      {
        url: '/',
        description: 'SmartRetailX Production ALB Gateway / Direct'
      }
    ],
    tags: [
      { name: 'Alerts & Webhooks', description: 'Prometheus Alertmanager and monitoring webhook receivers' },
      { name: 'System', description: 'Health check and transport diagnostics' }
    ]
  },
  apis: [__filename]
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

const renderSwaggerHtml = (openapiPath, title) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - Swagger UI</title>
  <link rel="stylesheet" type="text/css" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css">
  <link rel="shortcut icon" href="https://fastapi.tiangolo.com/img/favicon.png">
  <style>
    html { box-sizing: border-box; overflow-y: scroll; }
    *, *:before, *:after { box-sizing: inherit; }
    body { margin: 0; background: #fafafa; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-standalone-preset.js"></script>
  <script>
    window.onload = function() {
      SwaggerUIBundle({
        url: '${openapiPath}',
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIStandalonePreset
        ],
        plugins: [
          SwaggerUIBundle.plugins.DownloadUrl
        ],
        layout: 'StandaloneLayout'
      });
    };
  </script>
</body>
</html>`;

// Expose OpenAPI JSON spec across all supported documentation paths
const serveOpenApiJson = (req, res) => res.json(swaggerSpec);
app.get('/docs/notifications/openapi.json', serveOpenApiJson);
app.get('/docs/notifications/swagger.json', serveOpenApiJson);
app.get('/docs/openapi.json', serveOpenApiJson);
app.get('/docs/swagger.json', serveOpenApiJson);
app.get('/api-docs/openapi.json', serveOpenApiJson);
app.get('/api-docs/swagger.json', serveOpenApiJson);
app.get('/openapi.json', serveOpenApiJson);

// Mount Swagger UI on ALB Ingress path /docs/notifications and local fallbacks
const notifSwaggerHtml = renderSwaggerHtml('/docs/notifications/openapi.json', 'SmartRetailX Notification Service API');
app.get('/docs/notifications', (req, res) => { res.setHeader('Content-Type', 'text/html'); res.send(notifSwaggerHtml); });
app.get('/docs', (req, res) => { res.setHeader('Content-Type', 'text/html'); res.send(notifSwaggerHtml); });
app.get('/api-docs', (req, res) => { res.setHeader('Content-Type', 'text/html'); res.send(notifSwaggerHtml); });

/**
 * @openapi
 * /api/v1/alerts/webhook:
 *   post:
 *     tags:
 *       - Alerts & Webhooks
 *     summary: Prometheus Alertmanager Webhook Receiver
 *     description: Receives Prometheus Alertmanager firing/resolved alerts and logs diagnostic telemetry.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               alerts:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     status:
 *                       type: string
 *                       example: firing
 *                     labels:
 *                       type: object
 *                       properties:
 *                         alertname:
 *                           type: string
 *                           example: HighCpuUsage
 *                         severity:
 *                           type: string
 *                           example: critical
 *                     annotations:
 *                       type: object
 *                       properties:
 *                         summary:
 *                           type: string
 *                           example: High CPU threshold exceeded (>85%)
 *     responses:
 *       200:
 *         description: Alert payload processed successfully
 */
app.post('/api/v1/alerts/webhook', (req, res) => {
  const alerts = req.body.alerts || [];
  alerts.forEach(alert => {
    console.log(`[ALERTMANAGER RECEIVER] [${alert.status.toUpperCase()}] Alert: ${alert.labels.alertname} | Severity: ${alert.labels.severity} | Summary: ${alert.annotations.summary}`);
  });
  res.status(200).json({ status: 'received', count: alerts.length });
});

// SQS Client configuration (uses LocalStack when running locally)
const sqsConfig = {
  region: process.env.AWS_REGION || 'ap-south-1',
};

// SES Client configuration (uses real AWS SES to send actual emails)
const sesConfig = {
  region: SES_REGION,
  // Explicitly target real AWS SES unless localstack SES is specifically requested
  endpoint: process.env.USE_LOCALSTACK_SES === 'true' 
    ? process.env.AWS_ENDPOINT_URL 
    : `https://email.${SES_REGION}.amazonaws.com`,
};

// SQS reads from LocalStack queue
if (process.env.AWS_ENDPOINT_URL) {
  sqsConfig.endpoint = process.env.AWS_ENDPOINT_URL;
  sqsConfig.credentials = {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'mock',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'mock',
  };
}

if (process.env.USE_LOCALSTACK_SES === 'true') {
  sesConfig.credentials = {
    accessKeyId: 'mock',
    secretAccessKey: 'mock',
  };
}

const sqsClient = new SQSClient(sqsConfig);
const sesClient = new SESClient(sesConfig);

// -------------------------------------------------------------
// AWS SES & SMTP Email Sending Helper
// -------------------------------------------------------------
async function sendEmailNotification(recipientEmail, subject, htmlBody, textBody) {
  // 1. Try AWS SES first if not using mock endpoint
  if (process.env.USE_LOCALSTACK_SES !== 'true') {
    try {
      const params = {
        Source: SES_SENDER_EMAIL,
        Destination: {
          ToAddresses: [recipientEmail],
        },
        Message: {
          Subject: {
            Data: subject,
            Charset: 'UTF-8',
          },
          Body: {
            Html: {
              Data: htmlBody,
              Charset: 'UTF-8',
            },
            Text: {
              Data: textBody,
              Charset: 'UTF-8',
            },
          },
        },
      };

      const command = new SendEmailCommand(params);
      const result = await sesClient.send(command);
      console.log(`[SES EMAIL SENT] MessageId: ${result.MessageId} | To: ${recipientEmail} | Subject: "${subject}"`);
      return result;
    } catch (sesErr) {
      console.warn(`[SES FAILED] ${sesErr.message}. Attempting SMTP fallback...`);
    }
  }

  // 2. Fallback to Nodemailer SMTP
  if (smtpTransporter) {
    const mailOptions = {
      from: `SmartRetailX <${SMTP_FROM_EMAIL}>`,
      to: recipientEmail,
      subject: subject,
      text: textBody,
      html: htmlBody,
    };
    const info = await smtpTransporter.sendMail(mailOptions);
    console.log(`[SMTP EMAIL SENT] MessageId: ${info.messageId} | To: ${recipientEmail} | Subject: "${subject}"`);
    return info;
  }

  throw new Error('No available email transport succeeded (SES / SMTP).');
}

// -------------------------------------------------------------
// Admin & Customer Email Template Generators
// -------------------------------------------------------------
function buildAdminOrderNotificationEmail(order_id, customer_id, amount, product_name, quantity, payment_method) {
  const formattedAmount = typeof amount === 'number' ? amount.toFixed(2) : parseFloat(amount || 0).toFixed(2);
  const subject = `👑 [ADMIN ALERT] New Order #${order_id} Placed ($${formattedAmount})`;
  const htmlBody = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #f8fafb; border-radius: 12px;">
      <div style="background: linear-gradient(135deg, #4f46e5, #7c3aed); padding: 24px; border-radius: 12px 12px 0 0; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 22px;">👑 New Order Received!</h1>
        <p style="color: #c7d2fe; margin: 6px 0 0 0; font-size: 13px; font-weight: bold; text-transform: uppercase;">SmartRetailX Store Admin Notification</p>
      </div>
      <div style="background: white; padding: 24px; border-radius: 0 0 12px 12px; border: 1px solid #e5e7eb;">
        <p style="color: #374151; font-size: 15px;">Hello Admin,</p>
        <p style="color: #374151; font-size: 15px;">A new order <strong>#${order_id}</strong> has just been placed in the store:</p>
        
        <div style="background: #f5f3ff; border: 1px solid #ddd6fe; border-radius: 8px; padding: 16px; margin: 16px 0; text-align: center;">
          <p style="margin: 0; color: #4338ca; font-size: 12px; font-weight: bold; text-transform: uppercase;">TOTAL REVENUE</p>
          <p style="margin: 4px 0 0; color: #4f46e5; font-size: 28px; font-weight: 800;">$${formattedAmount}</p>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
          <tr style="background: #f9fafb;">
            <td style="padding: 10px 14px; font-size: 13px; color: #6b7280; border: 1px solid #e5e7eb;">Order ID</td>
            <td style="padding: 10px 14px; font-size: 13px; color: #111827; font-weight: 700; border: 1px solid #e5e7eb;">#${order_id}</td>
          </tr>
          <tr>
            <td style="padding: 10px 14px; font-size: 13px; color: #6b7280; border: 1px solid #e5e7eb;">Customer</td>
            <td style="padding: 10px 14px; font-size: 13px; color: #111827; font-weight: 600; border: 1px solid #e5e7eb;">${customer_id || 'Unknown Customer'}</td>
          </tr>
          <tr style="background: #f9fafb;">
            <td style="padding: 10px 14px; font-size: 13px; color: #6b7280; border: 1px solid #e5e7eb;">Product</td>
            <td style="padding: 10px 14px; font-size: 13px; color: #111827; font-weight: 600; border: 1px solid #e5e7eb;">${product_name || 'SmartRetailX Item'}</td>
          </tr>
          <tr>
            <td style="padding: 10px 14px; font-size: 13px; color: #6b7280; border: 1px solid #e5e7eb;">Quantity</td>
            <td style="padding: 10px 14px; font-size: 13px; color: #111827; font-weight: 600; border: 1px solid #e5e7eb;">${quantity || 1} units</td>
          </tr>
          <tr style="background: #f9fafb;">
            <td style="padding: 10px 14px; font-size: 13px; color: #6b7280; border: 1px solid #e5e7eb;">Payment Method</td>
            <td style="padding: 10px 14px; font-size: 13px; color: #111827; font-weight: 600; border: 1px solid #e5e7eb;">${payment_method || 'Digital Bank Transfer'}</td>
          </tr>
        </table>

        <p style="color: #6b7280; font-size: 13px;">Please log in to the SmartRetailX Admin Dashboard to review and fulfill this order.</p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
        <p style="color: #9ca3af; font-size: 11px; text-align: center;">SmartRetailX — Store Operations Management | Powered by AWS SES</p>
      </div>
    </div>
  `;
  const textBody = `ADMIN ALERT: New Order #${order_id} placed by ${customer_id} for ${product_name || 'Item'} (Qty: ${quantity || 1}). Total: $${formattedAmount}.`;
  return { subject, htmlBody, textBody };
}

function buildOrderConfirmationEmail(order_id, customer_id, amount) {
  const formattedAmount = typeof amount === 'number' ? amount.toFixed(2) : parseFloat(amount || 0).toFixed(2);
  const subject = `SmartRetailX — Order #${order_id} Confirmation`;
  const htmlBody = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #f8fafb; border-radius: 12px;">
      <div style="background: linear-gradient(135deg, #059669, #0d9488); padding: 24px; border-radius: 12px 12px 0 0; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 22px;">🛒 Order Confirmed!</h1>
      </div>
      <div style="background: white; padding: 24px; border-radius: 0 0 12px 12px; border: 1px solid #e5e7eb;">
        <p style="color: #374151; font-size: 15px;">Hi <strong>${customer_id || 'Valued Customer'}</strong>,</p>
        <p style="color: #374151; font-size: 15px;">Your order <strong>#${order_id}</strong> has been placed successfully and is now being processed.</p>
        <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 16px; margin: 16px 0; text-align: center;">
          <p style="margin: 0; color: #166534; font-size: 13px;">ORDER TOTAL</p>
          <p style="margin: 4px 0 0; color: #059669; font-size: 28px; font-weight: 800;">$${formattedAmount}</p>
        </div>
        <p style="color: #6b7280; font-size: 13px;">You will receive another email once your order is dispatched for delivery.</p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
        <p style="color: #9ca3af; font-size: 11px; text-align: center;">SmartRetailX — Fresh Organic Retail Platform | Powered by AWS SES</p>
      </div>
    </div>
  `;
  const textBody = `Order Confirmed! Hi ${customer_id || 'Valued Customer'}, your order #${order_id} has been placed successfully. Total: $${formattedAmount}. You will receive another email once dispatched.`;
  return { subject, htmlBody, textBody };
}

function buildPaymentReceiptEmail(order_id, customer_id, amount, transaction_id) {
  const subject = `SmartRetailX — Payment Receipt for Order #${order_id}`;
  const htmlBody = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #f8fafb; border-radius: 12px;">
      <div style="background: linear-gradient(135deg, #2563eb, #7c3aed); padding: 24px; border-radius: 12px 12px 0 0; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 22px;">💳 Payment Received!</h1>
      </div>
      <div style="background: white; padding: 24px; border-radius: 0 0 12px 12px; border: 1px solid #e5e7eb;">
        <p style="color: #374151; font-size: 15px;">Hi <strong>${customer_id || 'Valued Customer'}</strong>,</p>
        <p style="color: #374151; font-size: 15px;">We have successfully processed your payment for Order <strong>#${order_id}</strong>.</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
          <tr style="background: #f9fafb;">
            <td style="padding: 10px 14px; font-size: 13px; color: #6b7280; border: 1px solid #e5e7eb;">Transaction ID</td>
            <td style="padding: 10px 14px; font-size: 13px; color: #111827; font-weight: 600; border: 1px solid #e5e7eb;">${transaction_id || 'N/A'}</td>
          </tr>
          <tr>
            <td style="padding: 10px 14px; font-size: 13px; color: #6b7280; border: 1px solid #e5e7eb;">Amount Charged</td>
            <td style="padding: 10px 14px; font-size: 13px; color: #059669; font-weight: 800; border: 1px solid #e5e7eb;">$${amount || '0.00'}</td>
          </tr>
          <tr style="background: #f9fafb;">
            <td style="padding: 10px 14px; font-size: 13px; color: #6b7280; border: 1px solid #e5e7eb;">Status</td>
            <td style="padding: 10px 14px; font-size: 13px; color: #16a34a; font-weight: 600; border: 1px solid #e5e7eb;">✅ APPROVED</td>
          </tr>
        </table>
        <p style="color: #6b7280; font-size: 13px;">Thank you for shopping with SmartRetailX!</p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
        <p style="color: #9ca3af; font-size: 11px; text-align: center;">SmartRetailX — Fresh Organic Retail Platform | Powered by AWS SES</p>
      </div>
    </div>
  `;
  const textBody = `Payment Received! Hi ${customer_id || 'Valued Customer'}, payment of $${amount} for Order #${order_id} has been APPROVED (Txn: ${transaction_id || 'N/A'}). Thank you for shopping with SmartRetailX!`;
  return { subject, htmlBody, textBody };
}

function buildLowStockAlertEmail(product_name, product_id, remaining_stock, threshold, order_id) {
  const isOutOfStock = parseInt(remaining_stock, 10) === 0;
  const statusColor = isOutOfStock ? '#dc2626' : '#ea580c';
  const statusBg = isOutOfStock ? '#fef2f2' : '#fff7ed';
  const statusBorder = isOutOfStock ? '#fecaca' : '#fed7aa';
  const statusText = isOutOfStock ? '0 (OUT OF STOCK)' : `${remaining_stock} UNITS REMAINING`;
  const subject = `⚠️ SmartRetailX Stock Alert: '${product_name || product_id}' is below threshold (${remaining_stock} units)`;

  const htmlBody = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #f8fafb; border-radius: 12px;">
      <div style="background: linear-gradient(135deg, #b91c1c, #ea580c); padding: 24px; border-radius: 12px 12px 0 0; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 22px;">⚠️ Critical Stock Alert</h1>
        <p style="color: #fef08a; margin: 6px 0 0 0; font-size: 13px; font-weight: bold; text-transform: uppercase;">Inventory Threshold Warning (&lt; ${threshold || 10} Units)</p>
      </div>
      <div style="background: white; padding: 24px; border-radius: 0 0 12px 12px; border: 1px solid #e5e7eb;">
        <p style="color: #374151; font-size: 15px;">Hello Admin,</p>
        <p style="color: #374151; font-size: 15px;">A stock reduction has triggered a critical inventory alert. The following item requires replenishment:</p>
        
        <div style="background: ${statusBg}; border: 1px solid ${statusBorder}; border-radius: 8px; padding: 18px; margin: 16px 0; text-align: center;">
          <p style="margin: 0; color: #78350f; font-size: 12px; font-weight: bold; text-transform: uppercase;">CURRENT STOCK STATUS</p>
          <p style="margin: 6px 0 0; color: ${statusColor}; font-size: 26px; font-weight: 900;">${statusText}</p>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
          <tr style="background: #f9fafb;">
            <td style="padding: 10px 14px; font-size: 13px; color: #6b7280; border: 1px solid #e5e7eb;">Product Name</td>
            <td style="padding: 10px 14px; font-size: 13px; color: #111827; font-weight: 700; border: 1px solid #e5e7eb;">${product_name || 'N/A'}</td>
          </tr>
          <tr>
            <td style="padding: 10px 14px; font-size: 13px; color: #6b7280; border: 1px solid #e5e7eb;">Product SKU / ID</td>
            <td style="padding: 10px 14px; font-size: 13px; color: #111827; font-weight: 600; border: 1px solid #e5e7eb;">${product_id || 'N/A'}</td>
          </tr>
          <tr style="background: #f9fafb;">
            <td style="padding: 10px 14px; font-size: 13px; color: #6b7280; border: 1px solid #e5e7eb;">Triggering Order</td>
            <td style="padding: 10px 14px; font-size: 13px; color: #111827; font-weight: 600; border: 1px solid #e5e7eb;">${order_id ? `#${order_id}` : 'Direct Stock Deduction'}</td>
          </tr>
          <tr>
            <td style="padding: 10px 14px; font-size: 13px; color: #6b7280; border: 1px solid #e5e7eb;">Critical Threshold</td>
            <td style="padding: 10px 14px; font-size: 13px; color: #dc2626; font-weight: 700; border: 1px solid #e5e7eb;">&lt; ${threshold || 10} units</td>
          </tr>
        </table>

        <p style="color: #6b7280; font-size: 13px;">Please access the Staff / Admin dashboard to dispatch a restocking shipment.</p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
        <p style="color: #9ca3af; font-size: 11px; text-align: center;">SmartRetailX — Autonomous Inventory Monitoring System | Powered by AWS SES</p>
      </div>
    </div>
  `;
  const textBody = `CRITICAL STOCK ALERT! Product '${product_name}' (${product_id}) remaining stock is ${remaining_stock} (threshold: < ${threshold || 10}). Please restock.`;
  return { subject, htmlBody, textBody };
}

function buildOrderStatusUpdatedEmail(order_id, customer_id, product_name, status, updated_by, amount) {
  const formattedAmount = typeof amount === 'number' ? amount.toFixed(2) : parseFloat(amount || 0).toFixed(2);
  let statusColor = '#2563eb';
  let statusBg = '#eff6ff';
  let statusBorder = '#bfdbfe';
  let icon = '📦';

  if (status === 'Out for Delivery') {
    statusColor = '#7c3aed';
    statusBg = '#f5f3ff';
    statusBorder = '#ddd6fe';
    icon = '🚚';
  } else if (status === 'Delivered') {
    statusColor = '#16a34a';
    statusBg = '#f0fdf4';
    statusBorder = '#bbf7d0';
    icon = '✅';
  } else if (status === 'Cancelled') {
    statusColor = '#dc2626';
    statusBg = '#fef2f2';
    statusBorder = '#fecaca';
    icon = '❌';
  }

  const subject = `${icon} SmartRetailX — Order #${order_id} Status: ${status}`;
  const htmlBody = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #f8fafb; border-radius: 12px;">
      <div style="background: linear-gradient(135deg, #1e40af, #3b82f6); padding: 24px; border-radius: 12px 12px 0 0; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 22px;">${icon} Order Status Update</h1>
        <p style="color: #bfdbfe; margin: 6px 0 0 0; font-size: 14px;">Order #${order_id} &bull; ${status}</p>
      </div>
      <div style="background: white; padding: 24px; border-radius: 0 0 12px 12px; border: 1px solid #e5e7eb;">
        <p style="color: #374151; font-size: 15px;">Hello,</p>
        <p style="color: #374151; font-size: 15px;">The status for Order <strong>#${order_id}</strong> has transitioned in the fulfillment pipeline:</p>

        <div style="background: ${statusBg}; border: 1px solid ${statusBorder}; border-radius: 8px; padding: 18px; margin: 16px 0; text-align: center;">
          <p style="margin: 0; color: #4b5563; font-size: 12px; font-weight: bold; text-transform: uppercase;">CURRENT STAGE</p>
          <p style="margin: 6px 0 0; color: ${statusColor}; font-size: 24px; font-weight: 800;">${icon} ${status}</p>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
          <tr style="background: #f9fafb;">
            <td style="padding: 10px 14px; font-size: 13px; color: #6b7280; border: 1px solid #e5e7eb;">Order ID</td>
            <td style="padding: 10px 14px; font-size: 13px; color: #111827; font-weight: 600; border: 1px solid #e5e7eb;">#${order_id}</td>
          </tr>
          <tr>
            <td style="padding: 10px 14px; font-size: 13px; color: #6b7280; border: 1px solid #e5e7eb;">Product</td>
            <td style="padding: 10px 14px; font-size: 13px; color: #111827; font-weight: 600; border: 1px solid #e5e7eb;">${product_name || 'SmartRetailX Item'}</td>
          </tr>
          ${amount ? `
          <tr style="background: #f9fafb;">
            <td style="padding: 10px 14px; font-size: 13px; color: #6b7280; border: 1px solid #e5e7eb;">Order Total</td>
            <td style="padding: 10px 14px; font-size: 13px; color: #059669; font-weight: 800; border: 1px solid #e5e7eb;">$${formattedAmount}</td>
          </tr>
          ` : ''}
        </table>

        <p style="color: #6b7280; font-size: 13px;">You can view detailed real-time tracking logs directly from your SmartRetailX Dashboard.</p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
        <p style="color: #9ca3af; font-size: 11px; text-align: center;">SmartRetailX — Autonomous Event-Driven Microservices | Powered by AWS SES</p>
      </div>
    </div>
  `;
  const textBody = `Order #${order_id} Status Updated: ${status}. Product: ${product_name || 'Item'}.`;
  return { subject, htmlBody, textBody };
}

// -------------------------------------------------------------
// opossum Circuit Breaker Wrap for SES Email Dispatch
// -------------------------------------------------------------
async function triggerExternalMessage(detailType, customer_id, order_id, amount, transaction_id, extraData = {}) {
  const adminEmail = process.env.ADMIN_EMAIL || process.env.SES_FALLBACK_RECIPIENT || SES_SENDER_EMAIL || 'reemamohamed8761@gmail.com';
  let recipientEmail = adminEmail;

  if (customer_id && customer_id.includes('@')) {
    const isInternalTestDomain = customer_id.toLowerCase().endsWith('@smartretailx.com') ||
                               customer_id.toLowerCase().endsWith('@smartretailx.internal') ||
                               customer_id.toLowerCase().endsWith('@example.com');
    if (!isInternalTestDomain) {
      recipientEmail = customer_id;
    } else {
      console.log(`[SES SANDBOX ROUTING] Overriding unverified test recipient '${customer_id}' -> verified SES inbox '${adminEmail}'`);
    }
  }

  if (detailType === 'OrderPlaced') {
    // 1. Send Order Confirmation Email to the Customer
    const customerEmailObj = buildOrderConfirmationEmail(order_id, customer_id, amount);
    await sendEmailNotification(recipientEmail, customerEmailObj.subject, customerEmailObj.htmlBody, customerEmailObj.textBody);
    console.log(`[NOTIFICATION SERVICE] Order Confirmation email sent to Customer (${recipientEmail}) for Order #${order_id}.`);

    // 2. Always send New Order Placed Alert to the Admin
    try {
      const adminEmailObj = buildAdminOrderNotificationEmail(
        order_id,
        customer_id,
        amount,
        extraData.product_name,
        extraData.quantity,
        extraData.payment_method
      );
      await sendEmailNotification(adminEmail, adminEmailObj.subject, adminEmailObj.htmlBody, adminEmailObj.textBody);
      console.log(`[NOTIFICATION SERVICE] 👑 Admin New Order notification email sent to ${adminEmail} for Order #${order_id}.`);
    } catch (adminErr) {
      console.warn(`[NOTIFICATION SERVICE] Admin order notification warning:`, adminErr.message);
    }
  } else if (detailType === 'PaymentProcessed') {
    const { subject, htmlBody, textBody } = buildPaymentReceiptEmail(order_id, customer_id, amount, transaction_id);
    await sendEmailNotification(recipientEmail, subject, htmlBody, textBody);
    console.log(`[NOTIFICATION SERVICE] Payment Receipt email sent to ${recipientEmail} for Order #${order_id} (Txn: ${transaction_id}).`);
  } else if (detailType === 'LowStockAlert') {
    const { product_name, product_id, remaining_stock, threshold } = extraData;
    const { subject, htmlBody, textBody } = buildLowStockAlertEmail(product_name, product_id, remaining_stock, threshold, order_id);
    // Send directly to the Admin
    await sendEmailNotification(adminEmail, subject, htmlBody, textBody);
    console.log(`[NOTIFICATION SERVICE] ⚠️ Low Stock Alert email sent to Admin ${adminEmail} for ${product_name} (${remaining_stock} units left).`);
  } else if (detailType === 'OrderStatusUpdated' || detailType === 'DeliveryStatusUpdated' || detailType === 'OrderFulfillmentChanged' || detailType === 'DeliveryStatusChanged') {
    const { product_name, status, updated_by } = extraData;
    const { subject, htmlBody, textBody } = buildOrderStatusUpdatedEmail(order_id, customer_id, product_name, status, updated_by, amount);
    
    // Send to Customer
    await sendEmailNotification(recipientEmail, subject, htmlBody, textBody);
    console.log(`[NOTIFICATION SERVICE] Order Status Update email sent to Customer (${recipientEmail}) for Order #${order_id} (Status: ${status}).`);

    // Send Status Change Alert to Admin
    try {
      const adminSubject = `🔔 [ADMIN ALERT] Order #${order_id} Status Updated: ${status}`;
      await sendEmailNotification(adminEmail, adminSubject, htmlBody, textBody);
      console.log(`[NOTIFICATION SERVICE] 🔔 Admin Status Change alert email sent to ${adminEmail} for Order #${order_id}.`);
    } catch (adminErr) {
      console.warn(`[NOTIFICATION SERVICE] Admin status update email warning:`, adminErr.message);
    }
  } else {
    console.log(`[NOTIFICATION SERVICE] Received event type: ${detailType} — no email template configured.`);
  }
  return true;
}

const breakerOptions = {
  timeout: 15000,               // Allow 15s for SES API call (real SES can take 3–8s)
  errorThresholdPercentage: 50, // Trip breaker if failure rate exceeds 50%
  resetTimeout: 10000,          // Attempt to close breaker after 10 seconds
  volumeThreshold: 5            // Require at least 5 calls before circuit can trip
};

const messageBreaker = new Opossum(triggerExternalMessage, breakerOptions);
messageBreaker.fallback(() => {
  console.log('[NOTIFICATION SERVICE] [CIRCUIT BREAKER] SES email delivery unavailable. Falling back to internal audit logs.');
});

// Log circuit breaker state changes
messageBreaker.on('open', () => console.log('[CIRCUIT BREAKER] SES circuit OPENED — too many failures.'));
messageBreaker.on('halfOpen', () => console.log('[CIRCUIT BREAKER] SES circuit HALF-OPEN — testing recovery...'));
messageBreaker.on('close', () => console.log('[CIRCUIT BREAKER] SES circuit CLOSED — service recovered.'));
messageBreaker.on('failure', (err) => console.error('[CIRCUIT BREAKER] SES call failed:', err?.message || err));

// -------------------------------------------------------------

async function pollQueue() {
  console.log(`Polling SQS notification queue: ${QUEUE_URL}...`);
  try {
    const receiveParams = {
      QueueUrl: QUEUE_URL,
      MaxNumberOfMessages: 5,
      WaitTimeSeconds: 10,
    };

    const command = new ReceiveMessageCommand(receiveParams);
    const data = await sqsClient.send(command);

    if (data.Messages && data.Messages.length > 0) {
      console.log(`Received ${data.Messages.length} notification messages from SQS.`);
      for (const message of data.Messages) {
        await processMessage(message);
      }
    } else {
      console.log('No notification messages in queue.');
    }
  } catch (error) {
    console.error('Error polling SQS notification queue:', error.message);
  } finally {
    setTimeout(pollQueue, POLL_INTERVAL_MS);
  }
}

async function processMessage(message) {
  console.log(`Processing notification message ID: ${message.MessageId}`);
  try {
    const parsedBody = JSON.parse(message.Body);
    let eventPayload = parsedBody;

    if (parsedBody.detail) {
      eventPayload = parsedBody.detail;
    }

    const customer_id = eventPayload.customer_id;
    const order_id = eventPayload.order_id;
    const amount = eventPayload.total_amount !== undefined ? eventPayload.total_amount : (eventPayload.amount !== undefined ? eventPayload.amount : 0);
    const detailType = parsedBody['detail-type'] || parsedBody.detailType || '';
    const transaction_id = eventPayload.transaction_id || 'N/A';
    const status = eventPayload.status || eventPayload.delivery_status || (eventPayload.state_snapshot && eventPayload.state_snapshot.status) || 'Updated';
    const extraData = {
      product_name: eventPayload.product_name || (eventPayload.state_snapshot && eventPayload.state_snapshot.product_name) || 'SmartRetailX Item',
      product_id: eventPayload.product_id,
      remaining_stock: eventPayload.remaining_stock,
      threshold: eventPayload.threshold || 10,
      status: status,
      updated_by: eventPayload.updated_by || 'Operations Team'
    };

    // Execute SES email sending using Circuit Breaker wrapper
    await messageBreaker.fire(detailType, customer_id, order_id, amount, transaction_id, extraData);

    // Delete message from SQS
    const deleteParams = {
      QueueUrl: QUEUE_URL,
      ReceiptHandle: message.ReceiptHandle,
    };
    const deleteCommand = new DeleteMessageCommand(deleteParams);
    await sqsClient.send(deleteCommand);
    console.log(`Successfully deleted notification message ${message.MessageId} from SQS.`);
  } catch (error) {
    console.error(`Failed to process notification message ${message.MessageId}:`, error.message);
  }
}

/**
 * @openapi
 * /health:
 *   get:
 *     tags:
 *       - System
 *     summary: Health check endpoint
 *     description: Returns operational status and active AWS SES email transport configuration.
 *     responses:
 *       200:
 *         description: Service is healthy
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'notification-service',
    ses_sender: SES_SENDER_EMAIL,
    ses_region: SES_REGION,
  });
});

// Close X-Ray Express segment wrapper
app.use(AWSXRay.express.closeSegment());

app.listen(PORT, () => {
  console.log(`Notification Service running on port ${PORT}`);
  console.log(`[SES CONFIG] Sender: ${SES_SENDER_EMAIL} | Region: ${SES_REGION}`);
  pollQueue();
});
