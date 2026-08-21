# SmartRetailX - Frontend Build and S3 / CloudFront Deployment Script (PowerShell)
$ErrorActionPreference = "Stop"

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "Starting SmartRetailX Frontend Deployment" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

$WorkspaceRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$FrontendDir = Join-Path $WorkspaceRoot "frontend"
$TerraformDir = Join-Path $WorkspaceRoot "terraform"

Write-Host "Querying Terraform outputs for S3 Bucket and CloudFront ID..." -ForegroundColor Yellow
$BucketName = "smartretailx-frontend-production-532341581063"
$DistributionId = "E1ARTHJMAEA3C7"

try {
    Push-Location $TerraformDir
    $tfBucket = (terraform output -raw frontend_s3_bucket_name 2>$null)
    $tfDist = (terraform output -raw frontend_cloudfront_distribution_id 2>$null)
    if ($tfBucket -and -not $tfBucket.Contains("No output")) { $BucketName = $tfBucket }
    if ($tfDist -and -not $tfDist.Contains("No output")) { $DistributionId = $tfDist }
    Pop-Location
} catch {
    Write-Host "Using default configuration values..." -ForegroundColor DarkYellow
}

Write-Host "Target S3 Bucket: $BucketName" -ForegroundColor Green
Write-Host "CloudFront Distribution ID: $DistributionId" -ForegroundColor Green

# 1. Build Vite Frontend Application
Write-Host "`nBuilding Vite production bundle..." -ForegroundColor Yellow
Push-Location $FrontendDir
try {
    npm run build
} finally {
    Pop-Location
}

$DistDir = Join-Path $FrontendDir "dist"
if (-not (Test-Path $DistDir)) {
    Write-Error "Build failed: 'dist' directory not found in $FrontendDir"
    exit 1
}

# 2. Sync to S3
Write-Host "`nUploading static assets to s3://$BucketName/ ..." -ForegroundColor Yellow
aws s3 sync "$DistDir" "s3://$BucketName" --delete

Write-Host "Static files successfully synced to S3." -ForegroundColor Green

# 3. Invalidate CloudFront Cache
if ($DistributionId) {
    Write-Host "`nInvalidating CloudFront edge cache..." -ForegroundColor Yellow
    aws cloudfront create-invalidation --distribution-id $DistributionId --paths "/*"
    Write-Host "CloudFront cache invalidation initiated." -ForegroundColor Green
}

Write-Host "`n==========================================" -ForegroundColor Cyan
Write-Host "Frontend Deployment Complete!" -ForegroundColor Cyan
Write-Host "Live URL: https://d3f9d075q2bbyi.cloudfront.net" -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Cyan
