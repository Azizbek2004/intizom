import { useState, useEffect } from 'react';
import { useT } from '../i18n';
import { useGroups, createGroup, joinGroupByCode, leaveGroup, ensureGroupInviteIndex } from '../hooks/useFirestoreData';
import { parseSocialJoinError } from '@intizom/shared-logic';
import { Group, GroupType } from '@intizom/shared-types';
import { WebApp } from '../lib/telegram';

interface Props { uid: string }

type Modal = 'none' | 'createFamily' | 'joinFamily' | 'joinGroup' | 'createGroup';

export function SocialScreen({ uid }: Props) {
  const t = useT();
  const groups = useGroups(uid);

  const familyCircles = groups.filter((g) => g.type === 'family');
  const challenges = groups.filter((g) => g.type === 'friends');
  const communityGroups = groups.filter((g) => g.type === 'public');

  // Backfill invite index for groups created before groupInvites collection was used.
  useEffect(() => {
    groups
      .filter((g) => g.ownerId === uid && g.inviteCode)
      .forEach((g) => { ensureGroupInviteIndex(g, uid).catch(() => undefined); });
  }, [groups, uid]);

  const [modal, setModal] = useState<Modal>('none');
  const [inputCode, setInputCode] = useState('');
  const [inputName, setInputName] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2500); };
  const closeModal = () => { setModal('none'); setInputCode(''); setInputName(''); setError(null); };

  const handleJoin = async (type: GroupType) => {
    if (!inputCode.trim() || busy) return;
    setBusy(true); setError(null);
    try {
      await joinGroupByCode(uid, inputCode);
      showToast(t('social.joined'));
      closeModal();
    } catch (err) {
      const kind = parseSocialJoinError(err);
      if (kind === 'FAMILY_FULL') setError(t('social.familyFull'));
      else if (kind === 'PERMISSION_DENIED') setError(t('social.permissionDenied'));
      else setError(t('social.invalidCode'));
    } finally { setBusy(false); }
  };

  const handleCreate = async (type: GroupType) => {
    if (!inputName.trim() || busy) return;
    setBusy(true); setError(null);
    try {
      await createGroup(uid, inputName, type);
      showToast(t('social.created'));
      closeModal();
    } catch { setError(t('common.failed')); }
    finally { setBusy(false); }
  };

  const handleLeave = async (g: Group) => {
    if (!window.confirm(`Leave "${g.name}"?`)) return;
    await leaveGroup(uid, g.id, g.ownerId === uid);
    showToast(t('social.left'));
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code).then(() => showToast(t('social.copied')));
  };

  const shareVia = (code: string) => {
    const link = `https://t.me/${import.meta.env.VITE_BOT_USERNAME || 'intizom_bot'}?start=join_${code}`;
    if (WebApp) {
      WebApp.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(link)}`);
    } else {
      window.open(link, '_blank');
    }
  };

  return (
    <div className="screen">
      <h2 className="screen-title">🤝 {t('social.title')}</h2>

      {/* ── Family Circles ── */}
      <div className="section-label">{t('social.family')}</div>
      {familyCircles.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '20px 16px' }}>
          <div style={{ fontSize: 36, marginBottom: 8 }}>👨‍👩‍👧</div>
          <p style={{ color: 'var(--tg-hint)', fontSize: 14, marginBottom: 16 }}>{t('social.noFamily')}</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => setModal('createFamily')}>{t('social.createFamily')}</button>
            <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setModal('joinFamily')}>{t('social.joinFamily')}</button>
          </div>
        </div>
      ) : (
        familyCircles.map((g) => <GroupCard key={g.id} group={g} uid={uid} t={t} onLeave={handleLeave} onCopy={copyCode} onShare={shareVia} />)
      )}

      {/* ── Friend Challenges ── */}
      <div className="section-label" style={{ marginTop: 16 }}>{t('social.challenges')}</div>
      {challenges.length === 0 ? (
        <div className="card empty-social">
          <span>⚔️</span>
          <p>{t('social.noChallenges')}</p>
        </div>
      ) : (
        challenges.map((g) => <GroupCard key={g.id} group={g} uid={uid} t={t} onLeave={handleLeave} onCopy={copyCode} onShare={shareVia} />)
      )}

      {/* ── Community Groups ── */}
      <div className="section-label" style={{ marginTop: 16 }}>{t('social.groups')}</div>
      {communityGroups.length === 0 ? (
        <div className="card empty-social">
          <span>🕌</span>
          <p style={{ flex: 1 }}>{t('social.noGroups')}</p>
          <button className="btn btn-secondary" style={{ marginTop: 8 }} onClick={() => setModal('joinGroup')}>{t('social.joinGroup')}</button>
        </div>
      ) : (
        <>
          {communityGroups.map((g) => <GroupCard key={g.id} group={g} uid={uid} t={t} onLeave={handleLeave} onCopy={copyCode} onShare={shareVia} />)}
          <button className="btn btn-secondary" style={{ marginBottom: 8 }} onClick={() => setModal('joinGroup')}>{t('social.joinGroup')}</button>
        </>
      )}

      {toast && <div className="toast">{toast}</div>}

      {/* ── Modals ── */}
      {modal !== 'none' && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>

            {(modal === 'joinFamily' || modal === 'joinGroup') && (
              <>
                <h3 className="modal-title">{modal === 'joinFamily' ? t('social.joinFamily') : t('social.joinGroup')}</h3>
                <input
                  className="input" placeholder={t('social.inviteCode')} value={inputCode}
                  maxLength={6} onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                  autoFocus
                />
                {error && <div className="form-error">{error}</div>}
                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <button className="btn btn-primary" style={{ flex: 1, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={() => handleJoin(modal === 'joinFamily' ? 'family' : 'public')}>
                    {t('social.join')}
                  </button>
                  <button className="btn btn-secondary" style={{ flex: 1 }} onClick={closeModal}>{t('common.cancel')}</button>
                </div>
              </>
            )}

            {(modal === 'createFamily' || modal === 'createGroup') && (
              <>
                <h3 className="modal-title">{modal === 'createFamily' ? t('social.createFamily') : t('social.groups')}</h3>
                <input
                  className="input" placeholder={t('social.namePlaceholder')} value={inputName}
                  maxLength={50} onChange={(e) => setInputName(e.target.value)}
                  autoFocus
                />
                {error && <div className="form-error">{error}</div>}
                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <button className="btn btn-primary" style={{ flex: 1, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={() => handleCreate(modal === 'createFamily' ? 'family' : 'public')}>
                    {t('social.create')}
                  </button>
                  <button className="btn btn-secondary" style={{ flex: 1 }} onClick={closeModal}>{t('common.cancel')}</button>
                </div>
              </>
            )}

          </div>
        </div>
      )}
    </div>
  );
}

interface GroupCardProps {
  group: Group;
  uid: string;
  t: (k: string, v?: any) => string;
  onLeave: (g: Group) => void;
  onCopy: (code: string) => void;
  onShare: (code: string) => void;
}

function GroupCard({ group, uid, t, onLeave, onCopy, onShare }: GroupCardProps) {
  const isOwner = group.ownerId === uid;
  return (
    <div className="card group-card">
      <div className="group-header">
        <div>
          <div className="group-name">{group.name}</div>
          <div className="group-meta">
            {group.members.length} {t('social.members')} · {isOwner ? t('social.owner') : t('social.member')}
          </div>
        </div>
        <button className="icon-btn leave-btn" onClick={() => onLeave(group)}>✕</button>
      </div>
      {group.inviteCode && (
        <div className="group-code-row">
          <span className="group-code">{group.inviteCode}</span>
          <button className="btn btn-secondary" style={{ fontSize: 12, padding: '6px 10px' }} onClick={() => onCopy(group.inviteCode)}>
            📋 {t('social.copyCode')}
          </button>
          <button className="btn btn-secondary" style={{ fontSize: 12, padding: '6px 10px' }} onClick={() => onShare(group.inviteCode)}>
            📤
          </button>
        </div>
      )}
    </div>
  );
}
