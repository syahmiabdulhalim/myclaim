# Pain points that I found that should be solved in this project

 # 1-Masa boleh shorten if things automate 
- Claimant submit should direct to the system.
- Kafka should update dashboard and notifications automatic in the backend.
- SLA timer jalan & berhenti bila tunggu dokumen customer (RFI)
 
 # 2-Manager kurang visibility
 - Real time market summary by Kafka consumer.
 - Manager will have visibility in one dashboard without needing to wait for weekend compilation.

 # 3-Data claim redudant 
 -Single source of truth dalam PostgreSQL
 -Optimistic Locking like race conditions
 -Idempotent-key for uniq id for payments

 # 4-How to manage 1 system 6 diff branches claims
- Market scoping - they see what they are operations.
- Config driven - without hardcoded and if more than 6 countries in the future pun okay.
