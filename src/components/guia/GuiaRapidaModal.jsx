import React, { useState, useEffect } from 'react';
import './guia-rapida.css';

const PASOS_GUIA = [
    {
        etiqueta: 'Paso 1 de 4',
        titulo: 'Tu perfil y firma digital',
        descripcion:
            'Tu firma y tus datos de cuenta de cobro ya quedaron vinculados a tu usuario.',
        puntos: [
            'No necesitas volver a firmar manualmente en cada atención: tu firma se cargará sola en los documentos.',
            'Desde la pestaña Perfil puedes consultar tus métricas y cambiar tu PIN de ingreso cuando lo necesites.',
        ],
    },
    {
        etiqueta: 'Paso 2 de 4',
        titulo: 'Navegación rápida en la app',
        descripcion:
            'Muévete tocando los botones de la barra inferior o deslizando el dedo hacia los lados en cualquier pantalla.',
        puntos: [
            'Carnet: tu identificación digital para presentar al llegar al domicilio.',
            'Pacientes: listado completo con buscador, dirección y gestión de citas.',
            'Mis Pacientes: resumen rápido de sesiones restantes y atendidas.',
        ],
    },
    {
        etiqueta: 'Paso 3 de 4',
        titulo: 'Consentimiento y Evaluación inicial',
        descripcion:
            'En la primera cita de cada paciente, la app solicitará el Consentimiento Informado antes de abrir la historia clínica.',
        puntos: [
            'Entra a Pacientes, selecciona al usuario y pulsa Evaluación.',
            'El paciente (o su acudiente) debe leer las condiciones, marcar Autorizo y firmar con el dedo en pantalla.',
            'Al guardar, se abrirá automáticamente el formulario de Evaluación inicial.',
        ],
    },
    {
        etiqueta: 'Paso 4 de 4',
        titulo: 'Evoluciones y descarga de PDF',
        descripcion:
            'En las sesiones siguientes del mismo paciente entrarás directo a registrar su evolución diaria.',
        puntos: [
            'Historial clínico: consulta todas las valoraciones y evoluciones en orden cronológico.',
            'Descargar consentimiento: genera y comparte el PDF oficial firmado directamente desde la ficha del paciente.',
        ],
    },
];

export function debeMostrarGuiaRapida() {
    const cedula = localStorage.getItem('usuarioCedula');
    if (!cedula) return false;
    return localStorage.getItem(`guia_rapida_vista_${cedula}`) !== 'true';
}

const GuiaRapidaModal = ({ onClose }) => {
    const [pasoActual, setPasoActual] = useState(0);
    const totalPasos = PASOS_GUIA.length;
    const contenido = PASOS_GUIA[pasoActual];
    const esUltimo = pasoActual === totalPasos - 1;

    useEffect(() => {
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = '';
        };
    }, []);

    const cerrarYMarcarVista = () => {
        const cedula = localStorage.getItem('usuarioCedula');
        if (cedula) {
            localStorage.setItem(`guia_rapida_vista_${cedula}`, 'true');
        }
        onClose?.();
    };

    const handleSiguiente = () => {
        if (esUltimo) {
            cerrarYMarcarVista();
        } else {
            setPasoActual((prev) => prev + 1);
        }
    };

    const handleAnterior = () => {
        if (pasoActual > 0) {
            setPasoActual((prev) => prev - 1);
        }
    };

    return (
        <div
            className="guia-overlay"
            role="dialog"
            aria-modal="true"
            data-no-swipe="true"
        >
            <div className="guia-modal">
                <div className="guia-top-row">
                    <span className="guia-step-pill">{contenido.etiqueta}</span>
                    <button
                        type="button"
                        className="guia-skip-btn"
                        onClick={cerrarYMarcarVista}
                    >
                        Omitir
                    </button>
                </div>

                {/* Barra de progreso */}
                <div className="guia-progress-track">
                    {PASOS_GUIA.map((_, idx) => (
                        <button
                            key={idx}
                            type="button"
                            aria-label={`Ir al paso ${idx + 1}`}
                            className={`guia-progress-segment ${
                                idx <= pasoActual ? 'active' : ''
                            }`}
                            onClick={() => setPasoActual(idx)}
                        />
                    ))}
                </div>

                <div className="guia-content">
                    <h2>{contenido.titulo}</h2>
                    <p className="guia-desc">{contenido.descripcion}</p>

                    <ul className="guia-list">
                        {contenido.puntos.map((punto, index) => (
                            <li key={index}>{punto}</li>
                        ))}
                    </ul>
                </div>

                <div className="guia-actions">
                    {pasoActual > 0 ? (
                        <button
                            type="button"
                            className="btn-guia-prev"
                            onClick={handleAnterior}
                        >
                            Anterior
                        </button>
                    ) : (
                        <div />
                    )}

                    <button
                        type="button"
                        className="btn-guia-next"
                        onClick={handleSiguiente}
                    >
                        {esUltimo ? 'Entendido, comenzar' : 'Siguiente'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default GuiaRapidaModal;