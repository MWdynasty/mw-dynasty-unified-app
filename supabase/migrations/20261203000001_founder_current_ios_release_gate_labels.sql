-- Keep Founder launch gates tied to the current release instead of a stale build number.
-- This changes copy only; statuses and verification evidence remain untouched.
update public.founder_launch_gates
set title = 'Current signed iOS build produced',
    description = 'A valid signed IPA for com.mwdynasty.app must be produced from the current approved iOS source.',
    updated_at = now()
where gate_code = 'signed_build';

update public.founder_launch_gates
set title = 'Current build uploaded to TestFlight',
    description = 'The current signed build must reach TestFlight processing successfully.',
    updated_at = now()
where gate_code = 'testflight_uploaded';
