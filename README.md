# AI-Interview-Practice-System

## Personalized learning recommendations

The performance breakdown generates recommendations from completed interview
answers and weaknesses. Course details come from the provider-verified catalog
in `backend/app/services/learning_courses.py`; review the catalog periodically
because providers can change courses and pricing. Recommendations are stored
per interview and language, and generation failures can be retried.

The feature requires an access token from login. Existing users and interviews
are preserved, but users with older sessions must sign in again to view learning
recommendations. Tokens expire according to the existing JWT configuration.

Database revision `0002_learning_recommendations` adds two tables and depends
on `0001_initial_schema`. Back up the database before migrating. If the existing
database is not tracked by Alembic, compare its complete schema with the initial
revision and establish its baseline deliberately before running any upgrade;
do not blindly run the initial migration against existing tables. The migration
does not modify interview answers, scores, or hire recommendations.

## Voice answers

Choose text or voice in interview setup; the selected mode applies to every
question in that interview. Answer in the current website language: English uses `en-US`
speech recognition and Arabic uses `ar-SA`. A voice recording can be replayed,
discarded, or replaced before submission. Drafts remain in the browser. The
final recording is limited to three minutes and 10 MiB and is deleted after
processing; the transcript,
content feedback, and any available Azure fluency estimate remain in history.
Voice results require an access token and interview ownership. Users with an
expired or older session must sign in again.

The backend requires FFmpeg on its PATH and the packages in
`backend/requirements.txt`. Configure `AZURE_SPEECH_KEY` and
`AZURE_SPEECH_REGION` in the backend environment without exposing them to the
browser. Azure Speech receives the final audio; OpenAI receives the transcript.
Speech assessment is an estimate affected by accents, language mixing, noise,
and recording quality. Fluency is displayed as unavailable if Azure does not
return an assessment. Existing content scores and recommendations are not
recalculated from voice fluency.

Revision `0003_voice_answer_feedback` adds one table and depends on
`0002_learning_recommendations`; it does not change existing tables or
constraints. This revision and its prerequisite must be reviewed and applied
separately before voice answers work. An existing unversioned database must not
be upgraded without first reviewing its baseline and backup. No automatic
migration occurs on startup.

Azure F0 quotas and availability vary by resource and region; check current
usage and pricing before enabling the feature. Voice content feedback adds an
OpenAI request in addition to the existing evaluation request.