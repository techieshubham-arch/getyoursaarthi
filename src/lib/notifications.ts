interface SendEmailParams {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/**
 * Sends transactional emails via Resend's HTTP API (no extra SDK dependency).
 * When RESEND_API_KEY is not configured, logs a concise preview line instead.
 */
async function sendEmail({ to, subject, text, html }: SendEmailParams): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.EMAIL_FROM?.trim() || "GetYourSaarthi <notifications@getyoursaarthi.local>";

  if (!apiKey || !to) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`[email:skipped] to=${to} subject="${subject}"`);
    }
    return false;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, text, html }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error(`[email:failed] status=${res.status} body=${body}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[email:error]", err);
    return false;
  }
}

function appUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    process.env.BETTER_AUTH_URL?.replace(/\/$/, "") ||
    "http://localhost:3000"
  );
}

export async function notifyAdminNewRegistration(student: {
  name: string;
  email: string;
  phone: string;
  rollNumber: string;
  gender: string;
  hostel: string;
}) {
  const adminEmail = process.env.ADMIN_SEED_EMAIL?.trim();
  if (!adminEmail) return false;

  const adminUrl = `${appUrl()}/admin`;
  const subject = `New student awaiting approval: ${student.name} (${student.rollNumber})`;
  const text = [
    `A new hosteller has registered on GetYourSaarthi and needs approval.`,
    ``,
    `Name: ${student.name}`,
    `Roll Number: ${student.rollNumber}`,
    `Hostel: ${student.hostel} (${student.gender})`,
    `Phone: ${student.phone}`,
    `Email: ${student.email}`,
    ``,
    `Review and approve here: ${adminUrl}`,
  ].join("\n");

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;color:#1b1b3a">
      <h2 style="margin:0 0 8px">New student awaiting approval</h2>
      <p style="margin:0 0 16px;color:#575572">A hosteller just submitted their details on <strong>GetYourSaarthi</strong>.</p>
      <table style="width:100%;border-collapse:collapse;background:#fbf5ec;border-radius:12px;padding:12px">
        <tr><td style="padding:6px 10px;color:#575572">Name</td><td style="padding:6px 10px;font-weight:700">${escapeHtml(student.name)}</td></tr>
        <tr><td style="padding:6px 10px;color:#575572">Roll No</td><td style="padding:6px 10px;font-weight:700">${escapeHtml(student.rollNumber)}</td></tr>
        <tr><td style="padding:6px 10px;color:#575572">Hostel</td><td style="padding:6px 10px;font-weight:700">${escapeHtml(student.hostel)} (${escapeHtml(student.gender)})</td></tr>
        <tr><td style="padding:6px 10px;color:#575572">Phone</td><td style="padding:6px 10px;font-weight:700">${escapeHtml(student.phone)}</td></tr>
        <tr><td style="padding:6px 10px;color:#575572">Email</td><td style="padding:6px 10px">${escapeHtml(student.email)}</td></tr>
      </table>
      <p style="margin:20px 0 0">
        <a href="${adminUrl}" style="display:inline-block;background:#e86f51;color:#fff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:10px">
          Open Admin Dashboard
        </a>
      </p>
    </div>
  `;

  return sendEmail({ to: adminEmail, subject, text, html });
}

export async function notifyStudentVerificationResult(student: {
  name: string;
  email: string;
  approved: boolean;
  hostel?: string | null;
  reason?: string | null;
}) {
  const targetUrl = student.approved ? `${appUrl()}/questionnaire` : `${appUrl()}/onboarding`;
  const subject = student.approved
    ? "You’re verified on GetYourSaarthi!"
    : "Action needed: Update your GetYourSaarthi details";

  const text = student.approved
    ? `Hi ${student.name}, your account for ${student.hostel ?? "your hostel"} is approved! Start your questionnaire here: ${targetUrl}`
    : `Hi ${student.name}, our admin could not verify your details yet. Reason: ${student.reason ?? "Please check your roll number and hostel."} Update them here: ${targetUrl}`;

  const html = student.approved
    ? `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;color:#1b1b3a">
        <h2>You’re verified!</h2>
        <p style="color:#575572">Hi ${escapeHtml(student.name)}, your hostel group (${escapeHtml(student.hostel ?? "confirmed")}) is approved. Answer 15 quick lifestyle cards to unlock your roommate matches.</p>
        <p><a href="${targetUrl}" style="display:inline-block;background:#1e7e5a;color:#fff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:10px">Start Questionnaire</a></p>
      </div>`
    : `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;color:#1b1b3a">
        <h2>Please check your details</h2>
        <p style="color:#575572">Hi ${escapeHtml(student.name)}, our admin couldn't verify your registration yet: <strong>${escapeHtml(student.reason ?? "Please double-check your roll number and hostel.")}</strong></p>
        <p><a href="${targetUrl}" style="display:inline-block;background:#e86f51;color:#fff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:10px">Update &amp; Resubmit</a></p>
      </div>`;

  return sendEmail({ to: student.email, subject, text, html });
}

export async function notifyAdminNewReport(report: {
  reason: string;
  targetName: string;
}) {
  const adminEmail = process.env.ADMIN_SEED_EMAIL?.trim();
  if (!adminEmail) return false;

  const adminUrl = `${appUrl()}/admin`;
  const subject = `New safety report submitted against ${report.targetName}`;
  const text = `A student submitted a safety report against ${report.targetName}.\n\nReason: ${report.reason}\n\nReview reports: ${adminUrl}`;
  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;color:#1b1b3a">
      <h2>New safety report</h2>
      <p style="color:#575572">Target: <strong>${escapeHtml(report.targetName)}</strong></p>
      <p style="background:#feeaea;color:#c83333;padding:12px;border-radius:10px">${escapeHtml(report.reason)}</p>
      <p><a href="${adminUrl}" style="display:inline-block;background:#1f204a;color:#fff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:10px">Review Reports</a></p>
    </div>
  `;

  return sendEmail({ to: adminEmail, subject, text, html });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
