import { useEffect, useId, useRef, useState } from "react";
import UseAnimations from "react-useanimations";
import visibility3 from "react-useanimations/lib/visibility3";
import moreHorizontal from "react-useanimations/lib/moreHorizontal";

function PacientesAcordeon({
    title,
    subtitle,
    children,
    defaultOpen = false,
    esAdmin = false,
    onVerHistorial,
    onDescargarConsentimiento,
    cargandoHistorial = false,
    descargandoConsentimiento = false,
}) {
    const [abierto, setAbierto] = useState(defaultOpen);
    const [opcionesAbiertas, setOpcionesAbiertas] = useState(false);
    const menuRef = useRef(null);
    const contentId = useId();
    const menuId = useId();

    const handleToggle = (event) => {
        event.stopPropagation();
        setAbierto((prev) => !prev);
    };

    const handleToggleMenu = (event) => {
        event.stopPropagation();
        setOpcionesAbiertas((prev) => !prev);
    };

    useEffect(() => {
        if (!opcionesAbiertas) return;

        const manejarClicFuera = (evento) => {
            if (menuRef.current && !menuRef.current.contains(evento.target)) {
                setOpcionesAbiertas(false);
            }
        };

        const manejarEscape = (evento) => {
            if (evento.key === "Escape") {
                setOpcionesAbiertas(false);
            }
        };

        document.addEventListener("mousedown", manejarClicFuera);
        document.addEventListener("keydown", manejarEscape);

        return () => {
            document.removeEventListener("mousedown", manejarClicFuera);
            document.removeEventListener("keydown", manejarEscape);
        };
    }, [opcionesAbiertas]);

    const handleAbrirHistorial = (event) => {
        event.stopPropagation();
        setOpcionesAbiertas(false);
        onVerHistorial?.();
    };

    const handleDescargar = (event) => {
        event.stopPropagation();
        setOpcionesAbiertas(false);
        onDescargarConsentimiento?.();
    };

    return (
        <div
            className={`accordion__item ${abierto ? "is-open" : ""} ${
                opcionesAbiertas ? "has-open-menu" : ""
            }`}
        >
            <div className="accordion__header-row">
                <button
                    type="button"
                    className="accordion__header"
                    aria-expanded={abierto}
                    aria-controls={contentId}
                    onClick={handleToggle}
                >
                    <div className="accordion__title-group">
                        <h3 className="accordion__title">{title}</h3>
                        {subtitle && (
                            <p className="accordion__subtitle">{subtitle}</p>
                        )}
                    </div>

                    <span className="accordion__icon" aria-hidden="true">
                        <UseAnimations
                            animation={visibility3}
                            size={20}
                            active={!abierto}
                            strokeColor="currentColor"
                        />
                    </span>
                </button>

                {esAdmin && (
                    <div className="accordion__menu-wrapper" ref={menuRef}>
                        <button
                            type="button"
                            className={`accordion__menu-trigger ${
                                opcionesAbiertas ? "is-active" : ""
                            }`}
                            aria-label="Opciones del paciente"
                            aria-haspopup="menu"
                            aria-expanded={opcionesAbiertas}
                            aria-controls={menuId}
                            onClick={handleToggleMenu}
                        >
                            <UseAnimations
                                animation={moreHorizontal}
                                size={20}
                                autoplay={false}
                                interaction="hover-replay"
                                strokeColor="currentColor"
                            />
                        </button>

                        {opcionesAbiertas && (
                            <ul
                                id={menuId}
                                className="accordion__menu"
                                role="menu"
                            >
                                <li role="none">
                                    <button
                                        type="button"
                                        role="menuitem"
                                        className="accordion__menu-btn"
                                        onClick={handleAbrirHistorial}
                                        disabled={cargandoHistorial}
                                    >
                                        <span aria-hidden="true">📋</span>
                                        <span>
                                            {cargandoHistorial
                                                ? "Cargando historial..."
                                                : "Historial clínico"}
                                        </span>
                                    </button>
                                </li>

                                <li role="none">
                                    <button
                                        type="button"
                                        role="menuitem"
                                        className="accordion__menu-btn accordion__menu-btn--consent"
                                        onClick={handleDescargar}
                                        disabled={descargandoConsentimiento}
                                    >
                                        <span aria-hidden="true">📄</span>
                                        <span>
                                            {descargandoConsentimiento
                                                ? "Descargando..."
                                                : "Descargar consentimiento"}
                                        </span>
                                    </button>
                                </li>
                            </ul>
                        )}
                    </div>
                )}
            </div>

            <div
                id={contentId}
                className="accordion__collapse"
                aria-hidden={!abierto}
            >
                <div className="accordion__content">
                    <div className="accordion__body">{children}</div>
                </div>
            </div>
        </div>
    );
}

export default PacientesAcordeon;
