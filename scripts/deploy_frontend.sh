#!/usr/bin/env bash
# =============================================================================
# SmartRetailX - Frontend Build and S3 / CloudFront Deployment Script (Bash)
# =============================================================================

set -e

echo "=========================================="
echo "🚀 Starting SmartRetailX Frontend Deployment"
echo "=========================================="

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORKSPACE_ROOT="$(dirname "$SCRIPT_DIR")"
FRONTEND_DIR="$WORKSPACE_ROOT/frontend"
TERRAFORM_DIR="$WORKSPACE_ROOT/terraform"

# 1. Fetch Terraform outputs if available
echo -e "\n🔍 Querying Terraform outputs for S3 Bucket & CloudFront ID..."
cd "$TERRAFORM_DIR"
BUCKET_NAME=$(terraform output -raw frontend_s3_bucket_name 2>/dev/null || true)
DISTRIBUTION_ID=$(terraform output -raw frontend_cloudfront_distribution_id 2>/dev/null || true)
cd - > /dev/null

if [ -z "$BUCKET_NAME" ]; then
    read -p "Enter the Frontend S3 Bucket Name: " BUCKET_NAME
fi

if [ -z "$BUCKET_NAME" ]; then
    echo "❌ Error: S3 Bucket Name is required for deployment."
    exit 1
fi

echo "📦 Target S3 Bucket: $BUCKET_NAME"
if [ -n "$DISTRIBUTION_ID" ]; then
    echo "🌐 CloudFront Distribution ID: $DISTRIBUTION_ID"
fi

# 2. Build Vite Frontend Application
echo -e "\n🔨 Building Vite production bundle..."
cd "$FRONTEND_DIR"
npm run build
cd - > /dev/null

DIST_DIR="$FRONTEND_DIR/dist"
if [ ! -d "$DIST_DIR" ]; then
    echo "❌ Build failed: 'dist' directory not found in $FRONTEND_DIR"
    exit 1
fi

# 3. Sync to S3
echo -e "\n☁️ Uploading static assets to s3://$BUCKET_NAME/ ..."
aws s3 sync "$DIST_DIR" "s3://$BUCKET_NAME" --delete

echo "✅ Static files successfully synced to S3."

# 4. Invalidate CloudFront Cache
if [ -n "$DISTRIBUTION_ID" ]; then
    echo -e "\n🔄 Invalidating CloudFront edge cache..."
    aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION_ID" --paths "/*"
    echo "✅ CloudFront cache invalidation initiated."
fi

echo -e "\n=========================================="
echo "🎉 Frontend Deployment Complete!"
echo "=========================================="
