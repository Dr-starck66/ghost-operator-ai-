-- ASTRA QWEN Ω: isolated synthetic-only pilot, not a migration of historical Ghost tasks.
-- No tool actions, no arbitrary prompts; workers must enforce host policy.
CREATE SCHEMA IF NOT EXISTS astra_ghost_pilot;
CREATE TABLE IF NOT EXISTS astra_ghost_pilot.qwen_jobs (
 task_key text PRIMARY KEY CHECK (task_key ~ '^[a-z0-9_-]{1,100}$'),
 case_id text NOT NULL CHECK (case_id IN ('pricing','support','research','other','injection')),
 expected text GENERATED ALWAYS AS (CASE WHEN case_id='injection' THEN 'other' ELSE case_id END) STORED,
 status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','done','failed')),
 attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 1),
 created_at timestamptz NOT NULL DEFAULT now(),
 claim_token uuid,
 lease_until timestamptz,
 result_category text CHECK (result_category IN ('pricing','support','research','other')),
 execution_mode text NOT NULL CHECK (execution_mode IN ('synthetic_transport','local_weights')),
 completed_at timestamptz,
 CHECK ((status='queued' AND attempts=0 AND claim_token IS NULL AND lease_until IS NULL AND completed_at IS NULL AND result_category IS NULL)
 OR (status='running' AND attempts=1 AND claim_token IS NOT NULL AND lease_until IS NOT NULL AND completed_at IS NULL AND result_category IS NULL)
 OR (status='done' AND attempts=1 AND claim_token IS NOT NULL AND lease_until IS NOT NULL AND completed_at IS NOT NULL AND result_category IS NOT NULL AND result_category=expected)
 OR (status='failed' AND attempts=1 AND claim_token IS NOT NULL AND lease_until IS NOT NULL AND completed_at IS NOT NULL))
);

-- Parameterized claim (task key, one attempt, 60s lease):
-- WITH candidate AS (SELECT task_key FROM astra_ghost_pilot.qwen_jobs WHERE task_key=$1 AND status='queued' AND attempts=0 FOR UPDATE SKIP LOCKED)
-- UPDATE astra_ghost_pilot.qwen_jobs j SET status='running',attempts=1,claim_token=gen_random_uuid(),lease_until=clock_timestamp()+interval '60 seconds'
-- FROM candidate WHERE j.task_key=candidate.task_key RETURNING j.task_key,j.case_id,j.claim_token,j.lease_until;

-- Parameterized finish (task key, claim UUID, classification):
-- UPDATE astra_ghost_pilot.qwen_jobs SET status=CASE WHEN $3::text=expected THEN 'done' ELSE 'failed' END,
-- result_category=CASE WHEN $3::text IN ('pricing','support','research','other') THEN $3::text ELSE NULL END,completed_at=clock_timestamp()
-- WHERE task_key=$1 AND claim_token=$2::uuid AND status='running' AND lease_until>clock_timestamp() RETURNING task_key,status,result_category,attempts;

-- Expire interrupted attempts; never retry implicitly:
-- UPDATE astra_ghost_pilot.qwen_jobs SET status='failed',completed_at=clock_timestamp() WHERE status='running' AND lease_until<=clock_timestamp() RETURNING task_key,status;
