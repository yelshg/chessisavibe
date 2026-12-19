# Auth email templates

The sign-up, password and login emails Supabase sends (through Brevo, from noreply@chessisavibe.com).
They are pasted into Supabase → Authentication → Emails → Templates; these files are the copy we keep.
Subjects are in `subjects.json`. `{{ .ConfirmationURL }}`, `{{ .Email }}`, `{{ .NewEmail }}` and `{{ .Token }}` are filled in by Supabase.
