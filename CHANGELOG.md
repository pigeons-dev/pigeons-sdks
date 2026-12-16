# Changelog

## 0.1.2 (2026-12-16)

### Fixes

- send the thread and label filters with the query parameter names the API reads

### Documentation

- verify webhooks with Standard Webhooks and add sender authentication to message types
- note that templates run in a sandbox

## 0.1.1 (2026-12-16)

### Documentation

- use the Pigeons logo in READMEs

## 0.1.0 (2026-12-16)

### Features

- replace placeholder bootstrap with a one-time first release
- add Python SDK with full TypeScript parity, rename packages
- add deliverability stats types and resources
- add open tracking fields and trackOpens param to SDK types
- add topics resource and topicId support for campaigns and sequences
- add campaigns and sequences SDK resources
- add inboxes, webhooks, and thread management SDK resources
- add templates and contacts SDK resources
- initial typescript sdk for pigeons email infrastructure

### Fixes

- use a bootstrap placeholder version npm accepts
- switch auth header from Authorization Bearer to x-api-key

### Documentation

- rewrite SDK READMEs with accurate examples
- rewrite README, add contributing and security docs
- add readme with sdk usage examples
