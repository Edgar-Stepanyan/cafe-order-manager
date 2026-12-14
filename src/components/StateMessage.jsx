import { AlertCircle, LoaderCircle, PackageOpen } from 'lucide-react';

export function LoadingState({ label = 'Տվյալները բեռնվում են…' }) {
  return <div className="state-message" role="status"><LoaderCircle className="spin" size={24} /><span>{label}</span></div>;
}

export function ErrorState({ message, onRetry }) {
  return <div className="state-message state-error" role="alert"><AlertCircle size={24} /><div><strong>Չհաջողվեց ստանալ տվյալները</strong><p>{message}</p>{onRetry && <button className="button button-secondary" onClick={onRetry}>Կրկին փորձել</button>}</div></div>;
}

export function EmptyState({ title, description }) {
  return <div className="state-message"><PackageOpen size={28} /><div><strong>{title}</strong><p>{description}</p></div></div>;
}
