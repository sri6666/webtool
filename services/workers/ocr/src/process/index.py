import json
import boto3
import os
import csv
from io import StringIO

s3 = boto3.client('s3')

def handler(event, context):
    """
    Process Textract results and extract tables to CSV
    """
    try:
        job_id = event['jobId']
        blocks = event['textractStatus']['Payload']['blocks']

        # Extract text and tables
        full_text = extract_text(blocks)
        tables = extract_tables(blocks)

        # Upload to S3
        processed_bucket = os.environ['PROCESSED_BUCKET_NAME']
        org_id = event['orgId']

        # Upload full text
        text_key = f"{org_id}/ocr/{job_id}/text.txt"
        s3.put_object(
            Bucket=processed_bucket,
            Key=text_key,
            Body=full_text,
            ContentType='text/plain'
        )

        # Upload tables as CSV
        table_urls = []
        for i, table in enumerate(tables):
            csv_key = f"{org_id}/ocr/{job_id}/table_{i}.csv"
            csv_data = table_to_csv(table)

            s3.put_object(
                Bucket=processed_bucket,
                Key=csv_key,
                Body=csv_data,
                ContentType='text/csv'
            )

            table_urls.append(f"s3://{processed_bucket}/{csv_key}")

        return {
            'jobId': job_id,
            'textUrl': f"s3://{processed_bucket}/{text_key}",
            'tableUrls': table_urls,
            'characterCount': len(full_text),
            'tableCount': len(tables)
        }

    except Exception as e:
        print(f"Error processing results: {str(e)}")
        raise

def extract_text(blocks):
    """Extract all text from blocks"""
    text_parts = []
    for block in blocks:
        if block['BlockType'] == 'LINE':
            text_parts.append(block.get('Text', ''))
    return '\n'.join(text_parts)

def extract_tables(blocks):
    """Extract tables from blocks"""
    tables = []
    # TODO: Implement table extraction logic
    # This is a simplified placeholder
    return tables

def table_to_csv(table):
    """Convert table to CSV format"""
    output = StringIO()
    writer = csv.writer(output)

    for row in table:
        writer.writerow(row)

    return output.getvalue()
