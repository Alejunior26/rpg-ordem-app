import { useRef, useState } from "react";

export default function ChoiceLibrary({
  title, options, onSelect, onRemove, onBack, onClose, overlayStyle, panelStyle,
  dialogName = "power-library",
  searchLabel = "Buscar por nome, elemento ou trilha",
  emptyMessage = "Nenhum poder encontrado.",
  filters = [],
  categories = [],
}) {
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [category, setCategory] = useState("");
  const searchInput = useRef(null);
  const normalize = value => value.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{Diacritic}/gu, "");
  const search = normalize(query.trim());
  const groupOptions = options.filter(option => !activeFilter || option.filter === activeFilter);
  const groupCategories = categories.map((label, index) => ({ id: String(index), label }))
    .filter(({ id }) => groupOptions.some(option => String(option.item?.cat) === id));
  const visible = groupOptions.filter(option =>
    (category === "" || String(option.item?.cat) === category) &&
    normalize([option.nome, option.elemento, option.subtitle].filter(Boolean).join(" ")).includes(search)
  );

  function changeStep(action) {
    setQuery("");
    setActiveFilter("");
    setCategory("");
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
        {filters.length > 0 && (
          <div className="choice-library-filters" role="group" aria-label={categories.length ? "Tipos de item" : "Filtrar por categoria"}>
            {filters.map(filter => (
              <button
                key={filter.id}
                type="button"
                aria-pressed={activeFilter === filter.id}
                onClick={() => {
                  if (activeFilter !== filter.id) setCategory("");
                  setActiveFilter(filter.id);
                }}
              >
                {filter.label}
              </button>
            ))}
          </div>
        )}
        {groupCategories.length > 0 && (
          <div className="choice-library-filters choice-library-subfilters" role="group" aria-label="Categorias do tipo de item">
            <button type="button" aria-pressed={category === ""} onClick={() => setCategory("")}>Todas as categorias</button>
            {groupCategories.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={category === id} onClick={() => setCategory(id)}>Categoria {label}</button>
            ))}
          </div>
        )}
        <label className="choice-library-search">{searchLabel}
          <input ref={searchInput} type="search" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <div className="choice-library-options" key={`${activeFilter}:${category}`}>
          {visible.map(option => (
            <article key={option.id}>
              <h3>{option.nome}</h3>
              {(option.subtitle || option.elemento) && <small>{option.subtitle || option.elemento}</small>}
              {option.details && <p>{option.details}</p>}
              {option.desc && <p>{option.desc}</p>}
              {option.disabledReason && <p>{option.disabledReason}</p>}
              <button type="button" disabled={Boolean(option.disabledReason)} aria-label={`Escolher ${option.nome}`} onClick={() => changeStep(() => onSelect(option))}>Escolher</button>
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
