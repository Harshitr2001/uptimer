export interface Notice {
  event: 'down' | 'recovered' | 'test';
  name: string;
  detail: string;
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

const COLOURS = { down: '#b42318', recovered: '#067647', test: '#344054' };

const headline = ({ event, name }: Notice) =>
  ({
    down: `${name} is down`,
    recovered: `${name} is working again`,
    test: `Test alert for ${name}`
  })[event];

export function emailMessage(notice: Notice, appUrl: string) {
  const title = headline(notice);
  return {
    subject: title.replace(/[\r\n]+/g, ' '),
    text: `${title}\n\n${notice.detail}\n\nOpen Uptimer: ${appUrl}`,
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background:#f5f5f5;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
        style="max-width:520px;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px">
        <tr><td style="padding:24px">
          <p style="margin:0 0 16px;font-size:14px;color:#6b7280">Uptimer</p>
          <h1 style="margin:0 0 12px;font-size:20px;color:${COLOURS[notice.event]}">${escapeHtml(title)}</h1>
          <p style="margin:0 0 24px;font-size:15px;line-height:22px">${escapeHtml(notice.detail)}</p>
          <a href="${escapeHtml(appUrl)}" style="font-size:15px;color:#1d4ed8">Open Uptimer</a>
        </td></tr>
      </table>
    </td></tr></table>
  </body>
</html>`
  };
}

const ICONS = { down: ':red_circle:', recovered: ':white_check_mark:', test: ':information_source:' };

/** Slack treats these three characters as markup. */
const escapeSlack = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function slackText(notice: Notice, appUrl: string, memberIds = ''): string {
  const mentions = (memberIds.match(/\w+/g) ?? []).map((id) => `<@${id}> `).join('');
  return `${mentions}${ICONS[notice.event]} *${escapeSlack(headline(notice))}*\n${escapeSlack(notice.detail)}\n${appUrl}`;
}
