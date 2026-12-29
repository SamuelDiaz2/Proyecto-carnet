import UseAnimations from 'react-useanimations';
import phone from 'react-useanimations/lib/phone';
import mapPin from 'react-useanimations/lib/mapPin';
import filePlus from 'react-useanimations/lib/filePlus';
import trendingUp from 'react-useanimations/lib/trendingUp';
import PacientesAcordeon from './PacientesAcordeon';

export default function PacienteCard({
    paciente,
    onClick,
    esAdmin = false,
    onVerHistorial,
    onDescargarConsentimiento,
    cargandoHistorial = false,
    descargandoConsentimiento = false,
    estadoEvaluacionPaciente,
    onAbrirEvaluacion,
}) {
    return (
        <div className="paciente-card-item">
            <PacientesAcordeon
                title={paciente.nombre}
                subtitle={
                    paciente.tipo_identificacion
                        ? `${paciente.tipo_identificacion} ${paciente.identificacion}`
                        : `No. ${paciente.identificacion}`
                }
                esAdmin={esAdmin}
                onVerHistorial={onVerHistorial}
                onDescargarConsentimiento={onDescargarConsentimiento}
                cargandoHistorial={cargandoHistorial}
                descargandoConsentimiento={descargandoConsentimiento}
            >
                <div className="paciente-meta-list">
                    <p className="paciente-meta-item">
                        <UseAnimations animation={phone} size={22} />
                        <span>{paciente.telefono || 'Sin teléfono'}</span>
                    </p>

                    <p className="paciente-meta-item">
                        <UseAnimations animation={mapPin} size={22} />
                        <span>
                            {paciente.municipio || 'Sin municipio'}
                            {paciente.barrio ? ` - ${paciente.barrio}` : ''}
                        </span>
                    </p>
                </div>

                <div className="paciente-stats-row">
                    <span className="stat-badge stat-completed">
                        ✓ {paciente.sesionesRealizadas} atendidas
                    </span>
                    {paciente.sesionesSugeridas !== null && paciente.sesionesSugeridas !== undefined && (
                        <span className="stat-badge stat-suggested">
                            {paciente.sesionesSugeridas} sugeridas
                        </span>
                    )}
                    {paciente.sesionesRestantes !== null && paciente.sesionesRestantes !== undefined && (
                        <span className="stat-badge stat-remaining">
                            {paciente.sesionesRestantes} restantes
                        </span>
                    )}
                </div>

                {onAbrirEvaluacion && (
                    <div className="registro-espontaneo-container">
                        {estadoEvaluacionPaciente === null ||
                            estadoEvaluacionPaciente === undefined ? (
                            <p className="verificando-text">
                                Verificando historial clínico...
                            </p>
                        ) : (
                            <div className="botones-atencion-flex">
                                <div className="atencion-action">
                                    <button
                                        type="button"
                                        disabled={estadoEvaluacionPaciente}
                                        onClick={() =>
                                            onAbrirEvaluacion(paciente)
                                        }
                                        className={`btn-atencion ${estadoEvaluacionPaciente
                                            ? "btn-atencion-disabled"
                                            : "btn-evaluar"
                                            }`}
                                        aria-label="Registrar evaluación"
                                    >
                                        <UseAnimations
                                            animation={filePlus}
                                            size={32}
                                            strokeColor="currentColor"
                                        />
                                    </button>
                                    <span>Evaluación</span>
                                </div>

                                <div className="atencion-action">
                                    <button
                                        type="button"
                                        disabled={!estadoEvaluacionPaciente}
                                        onClick={() =>
                                            onAbrirEvaluacion(paciente)
                                        }
                                        className={`btn-atencion ${!estadoEvaluacionPaciente
                                            ? "btn-atencion-disabled"
                                            : "btn-evolucionar"
                                            }`}
                                        aria-label="Registrar evolución"
                                    >
                                        <UseAnimations
                                            animation={trendingUp}
                                            size={32}
                                            strokeColor="currentColor"
                                        />
                                    </button>
                                    <span>Evolución</span>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                <button
                    type="button"
                    className="btn-ver-historial"
                    onClick={onClick}
                >
                    Ver citas y detalles
                </button>
            </PacientesAcordeon>
        </div>
    );
}
