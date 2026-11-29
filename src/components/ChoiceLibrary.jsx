import { useRef, useState } from "react";

export default function ChoiceLibrary({
  title, options, onSelect, onRemove, onBack, onClose, overlayStyle, panelStyle,
  dialogName = "power-library",
  searchLabel = "Buscar por nome, elemento ou trilha",
  emptyMessage = "Nenhum poder encontrado.",
}) {
  const [query, setQuery] = useState("");
  const searchInput = useRef(null);
  const normalize = value => value.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{Diacritic}/gu, "");
  const search = normalize(query.trim());
  const visible = options.filter(option => normalize([option.nome, option.elemento, option.subtitle].filter(Boolean).join(" ")).includes(search));

  function changeStep(action) {
    setQuery("");
    searchInput.current?.focus();
    action();
  }

  return (
    <div style={overlayStyle} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div style={panelStyle} className="choice-library" role="dialog" aria-modal="true" aria-label={title}
        data-asa-dialog={dialogName} tabIndex={-1}>
        <header className="choice-library-header">
          <h2>{title}</h2>
          <button type="button" onClick={onClose}>Fechar</button>
        </header>
        <label className="choice-library-search">{searchLabel}
          <input ref={searchInput} type="search" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <div className="choice-library-options">
          {visible.map(option => (
            <article key={option.id}>
              <h3>{option.nome}</h3>
              {(option.subtitle || option.elemento) && <small>{option.subtitle || option.elemento}</small>}
              {option.details && <p>{option.details}</p>}
              {option.desc && <p>{option.desc}</p>}
              <button type="button" aria-label={`Escolher ${option.nome}`} onClick={() => changeStep(() => onSelect(option))}>Escolher</button>
            </article>
          ))}
          {visible.length === 0 && <p>{emptyMessage}</p>}
        </div>
        <footer className="choice-library-header">
          {onBack && <button type="button" onClick={() => changeStep(onBack)}>Voltar à escolha anterior</button>}
          {onRemove && <button type="button" onClick={onRemove}>Remover escolha atual</button>}
        </footer>
      </div>
    </div>
  );
}
