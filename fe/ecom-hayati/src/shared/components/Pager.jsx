// src/shared/components/Pager.jsx
// Kontrol halaman: Sebelumnya / nomor halaman terbatas / Berikutnya + info halaman. Tidak tampil bila hanya ada satu halaman.
function buildPageItems(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const items = [1];
  const start = current <= 3 ? 2 : Math.max(2, current - 1);
  const end = current >= total - 2 ? total - 1 : Math.min(total - 1, current + 1);

  if (start > 2) items.push('ellipsis-left');
  for (let p = start; p <= end; p += 1) items.push(p);
  if (end < total - 1) items.push('ellipsis-right');

  items.push(total);
  return items;
}

function Pager({ page, lastPage, onPage, onPageChange }) {
  const handlePage = onPage || onPageChange;
  if (lastPage <= 1) return null;

  const pageItems = buildPageItems(page, lastPage);

  return (
    <div className="dash-pager">
      <button
        id="btn-pager-prev"
        data-testid="btn-pager-prev"
        type="button"
        className="dash-btn outline"
        disabled={page <= 1}
        onClick={() => handlePage?.(page - 1)}
      >
        Sebelumnya
      </button>

      <div className="dash-pager-pages" aria-label="Pilih halaman">
        {pageItems.map((item) =>
          typeof item === 'number' ? (
            <button
              key={item}
              type="button"
              data-testid={`btn-pager-page-${item}`}
              className={`dash-pager-num${item === page ? ' is-active' : ''}`}
              aria-current={item === page ? 'page' : undefined}
              disabled={item === page}
              onClick={() => handlePage?.(item)}
            >
              {item}
            </button>
          ) : (
            <span key={item} className="dash-pager-ellipsis" aria-hidden="true">
              ...
            </span>
          ),
        )}
      </div>

      <button
        id="btn-pager-next"
        data-testid="btn-pager-next"
        type="button"
        className="dash-btn outline"
        disabled={page >= lastPage}
        onClick={() => handlePage?.(page + 1)}
      >
        Berikutnya
      </button>
    </div>
  );
}

export default Pager;
