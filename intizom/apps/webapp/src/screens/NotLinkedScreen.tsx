interface Props {
  notInTelegram?: boolean;
}

export function NotLinkedScreen({ notInTelegram }: Props) {
  return (
    <div className="not-linked">
      <div className="not-linked-icon">🔗</div>
      <h2 className="not-linked-title">
        {notInTelegram ? 'Open in Telegram' : 'Account Not Linked'}
      </h2>
      <p className="not-linked-desc">
        {notInTelegram
          ? 'This app must be opened from the INTIZOM Telegram bot. Tap the menu button in the bot chat.'
          : 'Your Telegram account is not linked to an INTIZOM profile yet. Open the mobile app → Profile → Generate a link code → send /link <code> to the bot.'}
      </p>
      {!notInTelegram && (
        <div style={{ marginTop: 24, padding: '12px 20px', background: 'var(--tg-secondary-bg)', borderRadius: 12, fontFamily: 'monospace', fontSize: 16, color: '#10b981' }}>
          /link 123456
        </div>
      )}
    </div>
  );
}
