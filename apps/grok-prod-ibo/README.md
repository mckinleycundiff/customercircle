# Production Grok publish folder

Self-contained copy of `apps/ibo` with **production** `public/config.js`.  
Grok binds one folder to one app slug: this publishes to **customercircle** (prod).  
Dev QA uses `apps/ibo` → **customercircle-dev**.

After changing `apps/ibo`, refresh this folder (copy + restore prod `config.js`) before a prod publish.