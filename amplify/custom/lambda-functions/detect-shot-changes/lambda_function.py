import json
import time
import boto3

from db_utils.connection import get_db_connection
from db_utils.queries import update_history_shot_changes

rekognition_client = boto3.client('rekognition')


def lambda_handler(event, context):
    print('Event:', json.dumps(event, indent=2))

    try:
        uuid = event['uuid']
        bucket_name = event['bucket_name']
        video_key = f'videos/{uuid}/{uuid}.mp4'

        # Start segment detection job
        start_params = {
            'Video': {
                'S3Object': {
                    'Bucket': bucket_name,
                    'Name': video_key
                }
            },
            'SegmentTypes': ['SHOT'],
            'JobTag': f'shotdetection-{uuid}'
        }

        start_response = rekognition_client.start_segment_detection(**start_params)
        job_id = start_response['JobId']
        print(f'Started Rekognition segment detection job: {job_id}')

        # Poll for job completion
        job_complete = False
        max_attempts = 60  # 5 minutes with 5 second intervals
        shot_changes = []

        while not job_complete and max_attempts > 0:
            time.sleep(5)  # Wait 5 seconds

            get_results_response = rekognition_client.get_segment_detection(JobId=job_id)

            if get_results_response['JobStatus'] == 'SUCCEEDED':
                job_complete = True

                # Process segments
                if 'Segments' in get_results_response:
                    shot_changes = [
                        {
                            'startTimecodeSMPTE': segment['StartTimecodeSMPTE'],
                            'endTimecodeSMPTE': segment['EndTimecodeSMPTE'],
                            'startTimestampMillis': segment['StartTimestampMillis'],
                            'endTimestampMillis': segment['EndTimestampMillis'],
                            'durationMillis': segment['DurationMillis'],
                            'confidence': segment['ShotSegment']['Confidence']
                        }
                        for segment in get_results_response['Segments']
                        if segment['Type'] == 'SHOT'
                    ]

            elif get_results_response['JobStatus'] == 'FAILED':
                raise Exception(f'Segment detection job failed: {json.dumps(get_results_response, default=str)}')

            max_attempts -= 1

        if not job_complete:
            raise Exception('Segment detection job did not complete within the timeout period')

        # Update PostgreSQL with shot changes
        conn = get_db_connection()
        try:
            update_history_shot_changes(conn, uuid, shot_changes)
        finally:
            conn.close()

        return {
            'statusCode': 200,
            'uuid': uuid,
            'shotChanges': shot_changes,
            'message': f'Successfully detected {len(shot_changes)} shot changes'
        }
    except Exception as error:
        print(f'Error: {error}')
        return {
            'statusCode': 500,
            'error': str(error)
        }
