# File Upload Security

Use this guidance whenever users can upload images, documents, archives, media, or other files.

File uploads are untrusted input.

## Validate File Type

Do not trust the filename or extension alone.

Validate:

- MIME type
- extension
- file signature when appropriate
- expected file structure

## Allowlist Types

Prefer an allowlist.

Example:

```text
Allowed:
image/jpeg
image/png
image/webp
```

Avoid relying only on blocked extensions.

## Size Limits

Enforce reasonable limits server-side.

Example:

```text
Maximum avatar size: 5 MB
```

Do not rely on frontend limits.

## File Names

Generate filenames server-side.

Example:

```text
550e8400-e29b-41d4-a716-446655440000.webp
```

Do not use the user-supplied filename directly.

## Path Traversal

Never allow paths like:

```text
../../config/.env
```

Normalize and validate paths.

Users should never control the storage directory directly.

## Storage

Prefer storing uploads:

- outside executable directories
- in object storage
- behind controlled access

Do not allow uploaded files to become executable server-side.

## Public Files

If files are public, assume anyone with the URL may access them.

Do not place confidential files in public storage.

## Images

For images, consider:

- decoding and re-encoding
- removing metadata when appropriate
- validating dimensions
- preventing decompression bombs

## Documents

For PDFs, DOCX, ZIP, and similar formats:

- treat them as potentially malicious
- do not execute embedded content
- use isolated parsers where possible

## Archives

Protect against:

- ZIP Slip
- archive bombs
- excessive extraction size
- nested archives

## Malware

For high-risk applications, consider malware scanning before files become available.

## Security Review

Check for:

- unrestricted file upload
- executable uploads
- path traversal
- MIME spoofing
- malicious SVG
- archive extraction attacks
- sensitive file exposure
