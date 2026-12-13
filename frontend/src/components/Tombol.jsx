// Tombol solid hangat dengan kilau yang mengikuti kursor.
export default function Tombol({ children, onClick, disabled = false, size = "md" }) {
  function gerak(e) {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  }

  return (
    <button
      type="button"
      className={`tombol tombol-${size}`}
      onClick={onClick}
      disabled={disabled}
      onPointerMove={gerak}
    >
      <span className="tombol-isi">{children}</span>
    </button>
  );
}