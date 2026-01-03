import json
import boto3
import os
import hmac
import hashlib
import requests
import psycopg2

def handler(event, context):
    """
    Send webhook notification for job completion
    """
    try:
        job_id = event['jobId']
        org_id = event['orgId']

        # Get webhook URL from database
        webhook_url, webhook_secret = get_webhook(org_id)

        if not webhook_url:
            print(f"No webhook configured for org {org_id}")
            return {'status': 'skipped'}

        # Prepare webhook payload
        payload = {
            'id': job_id,
            'type': 'ocr',
            'status': 'succeeded',
            'output': {
                'textUrl': event.get('processedResults', {}).get('Payload', {}).get('textUrl'),
                'tableUrls': event.get('processedResults', {}).get('Payload', {}).get('tableUrls', []),
                'summaryUrl': event.get('summary', {}).get('Payload', {}).get('summaryUrl')
            },
            'timestamp': context.aws_request_id
        }

        # Generate HMAC signature
        payload_str = json.dumps(payload)
        signature = hmac.new(
            webhook_secret.encode(),
            payload_str.encode(),
            hashlib.sha256
        ).hexdigest()

        # Send webhook
        headers = {
            'Content-Type': 'application/json',
            'X-Signature': f'sha256={signature}'
        }

        response = requests.post(
            webhook_url,
            data=payload_str,
            headers=headers,
            timeout=10
        )

        return {
            'status': 'sent',
            'statusCode': response.status_code
        }

    except Exception as e:
        print(f"Error sending webhook: {str(e)}")
        return {
            'status': 'failed',
            'error': str(e)
        }

def get_webhook(org_id):
    """Get webhook configuration from database"""
    # TODO: Implement PostgreSQL query
    # For now, return None
    return None, None
