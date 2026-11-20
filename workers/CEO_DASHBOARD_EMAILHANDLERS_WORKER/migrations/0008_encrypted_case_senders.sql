ALTER TABLE email_cases ADD COLUMN sender_ciphertext TEXT;
ALTER TABLE email_cases ADD COLUMN sender_nonce TEXT;
ALTER TABLE email_cases ADD COLUMN sender_key_version TEXT;
