import json
import boto3
import os

textract = boto3.client('textract')
s3 = boto3.client('s3')

def handler(event, context):
    """
    Start Textract document analysis job
    """
    try:
        job_id = event['jobId']
        org_id = event['orgId']
        input_file_id = event['inputFileId']

        # Get file metadata from database
        # TODO: Query PostgreSQL for file details

        # For now, assume file details are in event
        bucket = event.get('bucket', os.environ['RAW_BUCKET_NAME'])
        key = event.get('key')

        # Start Textract analysis
        response = textract.start_document_analysis(
            DocumentLocation={
                'S3Object': {
                    'Bucket': bucket,
                    'Name': key
                }
            },
            FeatureTypes=['TABLES', 'FORMS']
        )

        textract_job_id = response['JobId']

        return {
            'jobId': job_id,
            'textractJobId': textract_job_id,
            'status': 'STARTED'
        }

    except Exception as e:
        print(f"Error starting Textract: {str(e)}")
        raise
