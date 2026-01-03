import json
import boto3

textract = boto3.client('textract')

def handler(event, context):
    """
    Poll Textract job status
    """
    try:
        textract_job_id = event['textractJobId']['Payload']['textractJobId']

        response = textract.get_document_analysis(JobId=textract_job_id)

        status = response['JobStatus']

        result = {
            'status': status,
            'textractJobId': textract_job_id
        }

        if status == 'SUCCEEDED':
            result['blocks'] = response['Blocks']
            result['nextToken'] = response.get('NextToken')
        elif status == 'FAILED':
            result['error'] = response.get('StatusMessage', 'Unknown error')

        return result

    except Exception as e:
        print(f"Error polling Textract: {str(e)}")
        return {
            'status': 'FAILED',
            'error': str(e)
        }
