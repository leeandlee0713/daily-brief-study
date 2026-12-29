import React, { useRef, useState } from 'react';
import { Download, Upload, X, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useAppStore } from '../lib/storeContext';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { snap, updateSettings, exportBackup, importBackup, notify } = useAppStore();
  const [goal, setGoal] = useState(snap.state.dailyGoal);
  const [cap, setCap] = useState(snap.state.dailyReviewCap);
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleSave = () => {
    updateSettings({
      dailyGoal: Math.max(5, Math.min(200, Number(goal) || 20)),
      dailyReviewCap: Math.max(10, Math.min(200, Number(cap) || 60)),
    });
    notify('학습 목표 설정을 저장했습니다.');
    onClose();
  };

  const handleDownload = () => {
    const json = exportBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daily-brief-study-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('JSON 백업 파일을 다운로드했습니다.');
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    try {
      const text = await file.text();
      importBackup(text);
      onClose();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : '파일을 복원하지 못했습니다.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.56)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="surface-card w-full max-w-md p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 pb-4" style={{ borderBottom: '1px solid var(--border-hairline)' }}>
          <h2 id="settings-title" className="text-lg font-bold">
            학습 설정 및 데이터 백업
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="설정 닫기"
            className="flex h-10 w-10 items-center justify-center rounded-lg border-0 bg-transparent cursor-pointer"
            style={{ color: 'var(--ink-secondary)' }}
          >
            <X size={20} />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-sm font-medium mb-1" style={{ color: 'var(--ink-secondary)' }}>
                일일 학습 목표 (문항/카드)
              </span>
              <input
                type="number"
                min={5}
                max={200}
                value={goal}
                onChange={(e) => setGoal(Number(e.target.value))}
                className="w-full rounded-lg px-3 py-2 tnum"
                style={{
                  backgroundColor: 'var(--bg-sunk)',
                  border: '1px solid var(--border-strong)',
                }}
              />
            </label>
            <label className="block">
              <span className="block text-sm font-medium mb-1" style={{ color: 'var(--ink-secondary)' }}>
                일일 복습 상한 (SM-2)
              </span>
              <input
                type="number"
                min={10}
                max={200}
                value={cap}
                onChange={(e) => setCap(Number(e.target.value))}
                className="w-full rounded-lg px-3 py-2 tnum"
                style={{
                  backgroundColor: 'var(--bg-sunk)',
                  border: '1px solid var(--border-strong)',
                }}
              />
            </label>
          </div>

          <div className="surface-sunk p-3 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            <div className="flex items-center gap-2 font-semibold" style={{ color: 'var(--ink-primary)' }}>
              <ShieldCheck size={16} />
              <span>저장소 분리 상태 (dbs:v2)</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed">
              기존 <code>etc-study:v1</code> 데이터는 읽기 전용으로 보존하며, 이 앱의 SRS·통계는 독립 키(<code>dbs:v2:*</code>)에 저장됩니다. 일자 경계는 KST 04:00 기준입니다.
            </p>
            {snap.migratedFromV1 && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--ok)' }}>
                <CheckCircle2 size={14} /> 기존 etc-study 학습 기록 마이그레이션 완료
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={handleDownload}
              className="flex flex-1 min-w-[140px] items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-sunk)',
                border: '1px solid var(--border-strong)',
              }}
            >
              <Download size={16} /> JSON 백업
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex flex-1 min-w-[140px] items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-sunk)',
                border: '1px solid var(--border-strong)',
              }}
            >
              <Upload size={16} /> JSON 복원
            </button>
            <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={handleUpload} />
          </div>

          {err && (
            <p className="text-sm font-medium" style={{ color: 'var(--danger)' }} role="alert">
              {err}
            </p>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2 pt-4" style={{ borderTop: '1px solid var(--border-hairline)' }}>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium border-0 bg-transparent cursor-pointer"
            style={{ color: 'var(--ink-secondary)' }}
          >
            취소
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="rounded-lg px-4 py-2 text-sm font-semibold border-0 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
          >
            변경 저장
          </button>
        </div>
      </div>
    </div>
  );
}
