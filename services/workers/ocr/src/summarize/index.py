import json
import boto3
import os

bedrock = boto3.client('bedrock-runtime', region_name='us-east-1')

def handler(event, context):
    """
    Summarize OCR text using Bedrock Claude
    """
    try:
        job_id = event['jobId']
        text_url = event['processedResults']['Payload']['textUrl']

        # Download text from S3
        bucket, key = parse_s3_url(text_url)
        s3 = boto3.client('s3')
        response = s3.get_object(Bucket=bucket, Key=key)
        text = response['Body'].read().decode('utf-8')

        # Truncate if too long (Claude has token limits)
        max_chars = 100000
        if len(text) > max_chars:
            text = text[:max_chars]

        # Call Bedrock Claude for summarization
        prompt = f"""Please provide a concise summary of the following document text:

<document>
{text}
</document>

Provide a summary in 3-5 bullet points highlighting the key information."""

        body = json.dumps({
            "anthropic_version": "bedrock-2023-05-31",
            "max_tokens": 1024,
            "messages": [
                {
                    "role": "user",
                    "content": prompt
                }
            ]
        })

        response = bedrock.invoke_model(
            modelId='anthropic.claude-3-5-sonnet-20241022-v2:0',
            body=body
        )

        response_body = json.loads(response['body'].read())
        summary = response_body['content'][0]['text']

        # Upload summary to S3
        processed_bucket = os.environ['PROCESSED_BUCKET_NAME']
        org_id = event['orgId']
        summary_key = f"{org_id}/ocr/{job_id}/summary.txt"

        s3.put_object(
            Bucket=processed_bucket,
            Key=summary_key,
            Body=summary,
            ContentType='text/plain'
        )

        return {
            'jobId': job_id,
            'summaryUrl': f"s3://{processed_bucket}/{summary_key}",
            'summary': summary
        }

    except Exception as e:
        print(f"Error generating summary: {str(e)}")
        raise

def parse_s3_url(url):
    """Parse S3 URL into bucket and key"""
    parts = url.replace('s3://', '').split('/', 1)
    return parts[0], parts[1]
