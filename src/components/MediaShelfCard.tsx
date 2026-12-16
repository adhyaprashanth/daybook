import { useState } from 'react';
import { Bookmark, ExternalLink, Plus, Trash2 } from 'lucide-react';
import type { MediaItem, MediaStatus, MediaType } from '../types/daybook';

interface MediaShelfCardProps {
  items: MediaItem[];
  onAddItem: (title: string, type: MediaType, status: MediaStatus, url?: string, note?: string) => void;
  onCycleStatus: (id: string) => void;
  onDeleteItem: (id: string) => void;
}

const MEDIA_TYPES: MediaType[] = ['Movie', 'Show', 'Book', 'Link'];
const STATUS_FILTER: ('All' | MediaStatus)[] = ['All', 'To Watch/Read', 'In Progress', 'Done'];

function statusTagClass(status: MediaStatus): string {
  if (status === 'Done') return 'tag tag--mint';
  if (status === 'In Progress') return 'tag tag--pear';
  return 'tag';
}

export function MediaShelfCard({
  items,
  onAddItem,
  onCycleStatus,
  onDeleteItem,
}: MediaShelfCardProps) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<MediaType>('Book');
  const [url, setUrl] = useState('');
  const [filter, setFilter] = useState<'All' | MediaStatus>('All');
  const [showAdd, setShowAdd] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddItem(title.trim(), type, 'To Watch/Read', url.trim() || undefined);
    setTitle('');
    setUrl('');
    setShowAdd(false);
  };

  const visibleItems = items.filter((item) => (filter === 'All' ? true : item.status === filter));

  return (
    <section id="media-card" className="sheet-card col-12" aria-labelledby="media-heading">
      <div className="sheet-header">
        <div className="sheet-title-group">
          <span className="sheet-icon" aria-hidden="true">
            <Bookmark size={18} />
          </span>
          <div>
            <h2 id="media-heading" className="sheet-title">Recommendations & media shelf</h2>
            <p className="sheet-meta">
              Movies, shows, books, and links to check out later · click a status tag to advance it
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn btn--sm btn--primary"
          onClick={() => setShowAdd((v) => !v)}
          aria-expanded={showAdd}
        >
          <Plus size={15} />
          <span>{showAdd ? 'Close' : 'Save item'}</span>
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleSubmit} className="form-row">
          <select
            className="select"
            value={type}
            onChange={(e) => setType(e.target.value as MediaType)}
            aria-label="Media type"
            style={{ flex: '0 1 120px' }}
          >
            {MEDIA_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <input
            className="input"
            type="text"
            placeholder="Title (e.g., Dune: Part Two)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{ flex: '2 1 200px' }}
            autoFocus
          />
          <input
            className="input"
            type="url"
            placeholder="Link URL (optional)"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            style={{ flex: '1 1 180px' }}
          />
          <button type="submit" className="btn btn--primary btn--sm">
            Save
          </button>
        </form>
      )}

      <div className="pill-group" role="group" aria-label="Filter media shelf">
        {STATUS_FILTER.map((s) => (
          <button
            key={s}
            type="button"
            className={`pill ${filter === s ? 'pill--active' : ''}`}
            onClick={() => setFilter(s)}
            aria-pressed={filter === s}
          >
            {s}
          </button>
        ))}
      </div>

      {visibleItems.length === 0 ? (
        <p className="empty-note">Nothing saved under this status yet.</p>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: '10px',
          }}
        >
          {visibleItems.map((item) => (
            <div key={item.id} className="log-entry">
              <div className="log-entry-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span className="tag">{item.type}</span>
                  <button
                    type="button"
                    className={statusTagClass(item.status)}
                    style={{ border: 0, cursor: 'pointer' }}
                    onClick={() => onCycleStatus(item.id)}
                    title="Click to cycle status"
                  >
                    {item.status}
                  </button>
                </div>
                <button
                  type="button"
                  className="btn btn--ghost btn-icon--sm"
                  onClick={() => onDeleteItem(item.id)}
                  aria-label={`Remove ${item.title}`}
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
                <span>{item.title}</span>
                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="link-inline"
                    aria-label={`Open link for ${item.title}`}
                  >
                    <ExternalLink size={14} />
                  </a>
                )}
              </div>
              {item.note && <p className="sheet-meta">{item.note}</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
