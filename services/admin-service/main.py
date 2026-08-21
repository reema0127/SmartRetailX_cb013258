"""
SmartRetailX Admin & Promotions Management Microservice
Handles promotional campaign creation, flash sales scheduling, and PriceAndPromotionUpdate EventBridge dispatches.
"""
from fastapi import FastAPI, Depends, HTTPException, status, BackgroundTasks
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
import os
import json
import boto3
import urllib.request
from datetime import datetime, timedelta

app = FastAPI(
    title="SmartRetailX Admin & Promotion Management Service",
    version="1.0.0",
    docs_url=None
)

SWAGGER_DARK_CSS = "https://cdn.jsdelivr.net/npm/swagger-ui-themes@3.0.0/themes/3.x/theme-muted.css"

@app.get("/docs", include_in_schema=False)
@app.get("/api-docs", include_in_schema=False)
async def custom_swagger_ui():
    return get_swagger_ui_html(
        openapi_url=app.openapi_url or "/openapi.json",
        title=f"{app.title} - Swagger UI",
        swagger_css_url=SWAGGER_DARK_CSS,
        swagger_favicon_url="https://fastapi.tiangolo.com/img/favicon.png"
    )

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

EVENT_BUS_NAME = os.getenv("EVENT_BUS_NAME", "smartretailx-bus")
AWS_REGION = os.getenv("AWS_REGION", "ap-south-1")
AWS_ENDPOINT_URL = os.getenv("AWS_ENDPOINT_URL")

boto_args = {"region_name": AWS_REGION}
if AWS_ENDPOINT_URL:
    boto_args["endpoint_url"] = AWS_ENDPOINT_URL
    boto_args["aws_access_key_id"] = "mock"
    boto_args["aws_secret_access_key"] = "mock"

events_client = boto3.client("events", **boto_args)

# Pydantic Schemas
class PromotionCreate(BaseModel):
    product_id: str
    original_price: float
    promo_price: float
    discount_percentage: Optional[float] = 20.0
    promotion_code: Optional[str] = "FLASH2026"
    promo_start_time: Optional[str] = None
    promo_end_time: Optional[str] = None

class PromotionResponse(BaseModel):
    status: str
    message: str
    promotion_id: str
    product_id: str
    promo_price: float
    discount_percentage: float

from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import base64
import time

security = HTTPBearer(auto_error=False)

def parse_jwt_claims(token: str) -> Optional[dict]:
    """Safely decodes JWT payload to extract claims."""
    if not token or not isinstance(token, str):
        return None
    try:
        parts = token.split(".")
        if len(parts) >= 2:
            padding = "=" * (4 - len(parts[1]) % 4)
            decoded_bytes = base64.urlsafe_b64decode(parts[1] + padding)
            claims = json.loads(decoded_bytes.decode("utf-8"))
            if isinstance(claims, dict):
                return claims
    except Exception as e:
        print(f"[ADMIN-SERVICE JWT NOTICE] Could not decode claims: {e}")
    return None

def extract_role_from_token(token: str) -> tuple:
    """Extracts authoritative role and email from Cognito JWT claims."""
    claims = parse_jwt_claims(token)
    if not claims:
        return None, None, []
    
    # Check expiration if 'exp' timestamp is present
    exp = claims.get("exp")
    if exp is not None and isinstance(exp, (int, float)):
        if time.time() > exp:
            print(f"[ADMIN-SERVICE JWT NOTICE] Token has expired (exp: {exp})")
            return None, "expired", []

    # Extract user identity
    email = claims.get("email") or claims.get("cognito:username") or claims.get("username") or claims.get("sub")
    if not email:
        return None, None, []
    
    # Check Cognito User Pool Groups (cognito:groups)
    groups = claims.get("cognito:groups", [])
    if isinstance(groups, str):
        groups = [groups]
    
    role = None
    normalized_groups = [str(g).lower() for g in groups]
    if "admin" in normalized_groups:
        role = "admin"
    elif "staff" in normalized_groups:
        role = "staff"
    elif "driver" in normalized_groups:
        role = "driver"
    elif "customer" in normalized_groups:
        role = "customer"
    elif claims.get("custom:role"):
        role = str(claims.get("custom:role")).lower()
    else:
        # Fallback to email identifier if no group claim is attached
        email_lower = str(email).lower()
        if "admin" in email_lower:
            role = "admin"
        elif "staff" in email_lower:
            role = "staff"
        elif "driver" in email_lower:
            role = "driver"
        else:
            role = "customer"
            
    return email, role, groups

# Role-Based Access Control Dependency
def verify_role(allowed_roles: List[str]):
    """
    Authorizes request using Cognito User Pool Group membership.
    Rejects missing or invalid tokens with 401 Unauthorized.
    Rejects unauthorized roles with 403 Forbidden.
    """
    normalized_allowed = [r.lower() for r in allowed_roles]
    
    def role_checker(auth: Optional[HTTPAuthorizationCredentials] = Depends(security)):
        if not auth or not auth.credentials:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing or empty Authorization header. Bearer token required.",
                headers={"WWW-Authenticate": "Bearer"}
            )
        
        token = auth.credentials.strip()
        if not token:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Bearer token missing or empty.",
                headers={"WWW-Authenticate": "Bearer"}
            )
        
        claims = parse_jwt_claims(token)
        if claims is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or malformed authentication token.",
                headers={"WWW-Authenticate": "Bearer"}
            )
            
        exp = claims.get("exp")
        if exp is not None and isinstance(exp, (int, float)):
            if time.time() > exp:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Authentication token has expired.",
                    headers={"WWW-Authenticate": "Bearer"}
                )

        email, role, groups = extract_role_from_token(token)
        if not email or not role:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Unable to determine user identity from token.",
                headers={"WWW-Authenticate": "Bearer"}
            )
        
        if role not in normalized_allowed:
            print(f"[RBAC FORBIDDEN] User '{email}' with role '{role}' (groups: {groups}) rejected. Allowed: {allowed_roles}")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Insufficient permissions. Required one of roles: {allowed_roles}"
            )
        
        print(f"[RBAC AUTHORIZED] User '{email}' authorized with role '{role}' from groups {groups}.")
        return {"role": role, "email": email, "groups": groups}
    return role_checker

def publish_price_promotion_event(event_type: str, detail: dict):
    try:
        events_client.put_events(
            Entries=[{
                "Source": "smartretailx.admin",
                "DetailType": event_type,
                "Detail": json.dumps(detail),
                "EventBusName": EVENT_BUS_NAME
            }]
        )
        print(f"[EVENTBRIDGE PUBLISHED] '{event_type}' dispatched to bus '{EVENT_BUS_NAME}'.")
    except Exception as e:
        print(f"[EVENTBRIDGE WARNING] {e}")

def notify_websocket_gateway(event_name: str, payload: dict):
    try:
        ws_url = os.getenv("WEBSOCKET_GATEWAY_URL", "http://localhost:9001/api/v1/broadcast/promotion")
        req = urllib.request.Request(
            ws_url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        with urllib.request.urlopen(req, timeout=3) as resp:
            pass
    except Exception as e:
        print(f"[WEBSOCKET PUSH WARNING] {e}")

@app.post("/api/v1/admin/promotions", response_model=PromotionResponse, status_code=status.HTTP_201_CREATED)
def create_promotion(
    promo: PromotionCreate,
    background_tasks: BackgroundTasks,
    user: dict = Depends(verify_role(["admin", "staff"]))
):
    promo_id = f"PROMO-{int(datetime.utcnow().timestamp())}"
    start_time = promo.promo_start_time or datetime.utcnow().isoformat()
    end_time = promo.promo_end_time or (datetime.utcnow() + timedelta(days=1)).isoformat()

    event_detail = {
        "promotion_id": promo_id,
        "product_id": promo.product_id,
        "original_price": promo.original_price,
        "discount_price": promo.promo_price,
        "promo_price": promo.promo_price,
        "is_on_sale": True,
        "discount_percentage": promo.discount_percentage,
        "promotion_code": promo.promotion_code,
        "promo_start_time": start_time,
        "promo_end_time": end_time,
        "created_by": user.get("email"),
        "timestamp": datetime.utcnow().isoformat()
    }

    # Publish PriceAndPromotionUpdate to EventBridge & WebSocket Gateway
    background_tasks.add_task(publish_price_promotion_event, "PriceAndPromotionUpdate", event_detail)
    background_tasks.add_task(
        notify_websocket_gateway,
        "PriceAndPromotionUpdate",
        {
            "product_id": promo.product_id,
            "original_price": promo.original_price,
            "discount_price": promo.promo_price,
            "new_price": promo.promo_price,
            "is_on_sale": True,
            "promotion_code": promo.promotion_code,
            "message": f"🔥 FLASH SALE! Item {promo.product_id} price dropped to ${promo.promo_price:.2f} ({promo.discount_percentage}% OFF)!"
        }
    )

    return PromotionResponse(
        status="success",
        message=f"Promotional campaign '{promo_id}' created successfully for product {promo.product_id}.",
        promotion_id=promo_id,
        product_id=promo.product_id,
        promo_price=promo.promo_price,
        discount_percentage=promo.discount_percentage or 20.0
    )

@app.delete("/api/v1/admin/promotions/{id}")
def delete_promotion(
    id: str,
    background_tasks: BackgroundTasks,
    user: dict = Depends(verify_role(["admin", "staff"]))
):
    event_detail = {
        "promotion_id": id,
        "action": "DELETED",
        "terminated_by": user.get("email"),
        "timestamp": datetime.utcnow().isoformat()
    }

    background_tasks.add_task(publish_price_promotion_event, "PriceAndPromotionUpdate", event_detail)

    return {
        "status": "success",
        "message": f"Promotion '{id}' terminated early. Cache invalidation event dispatched."
    }

@app.get("/health")
def healthcheck():
    return {"status": "healthy", "service": "admin-service"}
