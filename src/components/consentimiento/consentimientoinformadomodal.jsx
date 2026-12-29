import React, { useState, useRef, useEffect } from 'react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebaseConfig.js';
import { supabase } from '../../lib/supabaseClient.js';
import './consentimiento.css';

function PadFirma({ label, sublabel, onChangeFirma }) {
    const canvasRef = useRef(null);
    const dibujandoRef = useRef(false);
    const [tieneTrazo, setTieneTrazo] = useState(false);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ratio = Math.max(window.devicePixelRatio || 1, 1);
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * ratio;
        canvas.height = rect.height * ratio;
        const ctx = canvas.getContext('2d');
        ctx.scale(ratio, ratio);
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#0f172a';
    }, []);

    const obtenerCoords = (e) => {
        const rect = canvasRef.current.getBoundingClientRect();
        const punto = e.touches ? e.touches[0] : e;
        return {
            x: punto.clientX - rect.left,
            y: punto.clientY - rect.top,
        };
    };

    const iniciarTrazo = (e) => {
        dibujandoRef.current = true;
        const ctx = canvasRef.current.getContext('2d');
        const { x, y } = obtenerCoords(e);
        ctx.beginPath();
        ctx.moveTo(x, y);
    };

    const moverTrazo = (e) => {
        if (!dibujandoRef.current) return;
        const ctx = canvasRef.current.getContext('2d');
        const { x, y } = obtenerCoords(e);
        ctx.lineTo(x, y);
        ctx.stroke();
        if (!tieneTrazo) setTieneTrazo(true);
    };

    const terminarTrazo = () => {
        if (!dibujandoRef.current) return;
        dibujandoRef.current = false;
        if (tieneTrazo) {
            onChangeFirma(canvasRef.current.toDataURL('image/png'));
        }
    };

    const limpiar = () => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setTieneTrazo(false);
        onChangeFirma('');
    };

    return (
        <div className="firma-box" data-no-swipe="true">
            <div className="firma-box-header">
                <div>
                    <strong>{label}</strong>
                    {sublabel && <small>{sublabel}</small>}
                </div>
                {tieneTrazo && (
                    <button type="button" className="btn-limpiar-firma" onClick={limpiar}>
                        Limpiar
                    </button>
                )}
            </div>
            <canvas
                ref={canvasRef}
                className="firma-canvas"
                onMouseDown={iniciarTrazo}
                onMouseMove={moverTrazo}
                onMouseUp={terminarTrazo}
                onMouseLeave={terminarTrazo}
                onTouchStart={iniciarTrazo}
                onTouchMove={moverTrazo}
                onTouchEnd={terminarTrazo}
            />
            {!tieneTrazo && <span className="firma-placeholder">Firme aquí con el dedo</span>}
        </div>
    );
}

const ConsentimientoInformadoModal = ({ paciente, onClose, onAutorizado, onRechazado }) => {
    const profesionalNombre = localStorage.getItem('usuarioNombre') || '';
    const profesionalCedula = localStorage.getItem('usuarioCedula') || '';
    const profesionalEspecialidad = localStorage.getItem('usuarioProfesion') || 'Fisioterapeuta';

    const pacienteNombre = paciente?.nombre || 'Paciente';
    const pacienteCedula = String(paciente?.cedula || paciente?.identificacion || '');

    const [calidad, setCalidad] = useState('paciente'); // 'paciente' | 'acudiente'
    const [acudienteNombre, setAcudienteNombre] = useState('');
    const [acudienteCedula, setAcudienteCedula] = useState('');
    const [lugarExpedicion, setLugarExpedicion] = useState(paciente?.ciudad || 'Funza');
    const [decision, setDecision] = useState(''); // 'autorizo' | 'no_autorizo'

    const [firmaPaciente, setFirmaPaciente] = useState('');
    const [firmaTerapeutaGuardada, setFirmaTerapeutaGuardada] = useState(
        localStorage.getItem('usuarioFirma') || ''
    );
    const [firmaTerapeutaManual, setFirmaTerapeutaManual] = useState('');
    const [cargandoFirmaProf, setCargandoFirmaProf] = useState(true);

    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState('');

    // Bloquear scroll del fondo y cargar la firma guardada del profesional desde Firestore
    useEffect(() => {
        document.body.style.overflow = 'hidden';

        const cargarFirmaProfesional = async () => {
            if (!profesionalCedula) {
                setCargandoFirmaProf(false);
                return;
            }
            try {
                const snap = await getDoc(doc(db, 'autorizados', profesionalCedula));
                if (snap.exists()) {
                    const data = snap.data();
                    // Soporta los posibles nombres de campo donde hayas guardado la firma
                    const firma =
                        data.firmaURL ||
                        data.firma ||
                        data.firma_url ||
                        data.firmaDigital ||
                        '';
                    if (firma) {
                        setFirmaTerapeutaGuardada(firma);
                        localStorage.setItem('usuarioFirma', firma);
                    }
                }
            } catch (err) {
                console.warn('No se pudo consultar la firma del profesional:', err.message);
            } finally {
                setCargandoFirmaProf(false);
            }
        };

        cargarFirmaProfesional();

        return () => {
            document.body.style.overflow = '';
        };
    }, [profesionalCedula]);

    const firmanteNombreFinal =
        calidad === 'paciente' ? pacienteNombre : acudienteNombre.trim();
    const firmanteCedulaFinal =
        calidad === 'paciente' ? pacienteCedula : acudienteCedula.trim();
    const firmaTerapeutaFinal = firmaTerapeutaGuardada || firmaTerapeutaManual;

    const handleGuardar = async (e) => {
        e.preventDefault();
        setError('');

        if (calidad === 'acudiente' && (!acudienteNombre.trim() || !acudienteCedula.trim())) {
            setError('Completa el nombre y cédula del acudiente.');
            return;
        }
        if (!decision) {
            setError('Debes marcar "Autorizo" o "No autorizo" para continuar.');
            return;
        }
        if (!firmaPaciente) {
            setError('Falta la firma del paciente o acudiente.');
            return;
        }
        if (!firmaTerapeutaFinal) {
            setError('Falta la firma del terapeuta.');
            return;
        }

        try {
            setGuardando(true);
            const fechaISO = new Date().toISOString();

            const payload = {
                paciente_id: paciente.id,
                tipo_registro: 'consentimiento_informado',
                profesion_especialidad: profesionalEspecialidad,
                profesional_nombre: profesionalNombre,
                profesional_cedula: profesionalCedula,
                created_at: fechaISO,
                datos_formulario: {
                    documento: 'CONSENTIMIENTO INFORMADO',
                    fecha: fechaISO,
                    calidad_firmante: calidad,
                    firmante_nombre: firmanteNombreFinal,
                    firmante_cedula: firmanteCedulaFinal,
                    lugar_expedicion: lugarExpedicion.trim(),
                    paciente_nombre: pacienteNombre,
                    paciente_cedula: pacienteCedula,
                    terapeuta_nombre: profesionalNombre,
                    terapeuta_cedula: profesionalCedula,
                    decision, // 'autorizo' | 'no_autorizo'
                    firma_paciente: firmaPaciente,
                    firma_terapeuta: firmaTerapeutaFinal,
                },
            };

            const { data, error: sbError } = await supabase
                .from('evoluciones_atencion')
                .insert([payload])
                .select()
                .single();

            if (sbError) throw sbError;

            if (!firmaTerapeutaGuardada && firmaTerapeutaManual) {
                if (!profesionalCedula) {
                    alert(
                        'El consentimiento se guardó, pero no se pudo asociar la firma del terapeuta con su perfil porque falta su cédula.'
                    );
                } else {
                    try {
                        await updateDoc(
                            doc(db, 'autorizados', profesionalCedula),
                            { firmaURL: firmaTerapeutaManual }
                        );
                        setFirmaTerapeutaGuardada(firmaTerapeutaManual);
                        localStorage.setItem('usuarioFirma', firmaTerapeutaManual);
                    } catch (firebaseError) {
                        console.error(
                            'El consentimiento se guardó, pero no se pudo guardar la firma del terapeuta en Firebase:',
                            firebaseError
                        );
                        alert(
                            'El consentimiento se guardó, pero la firma del terapeuta no pudo guardarse en Firebase. Revisa las reglas de Firestore.'
                        );
                    }
                }
            }

            if (decision === 'autorizo') {
                onAutorizado?.(data);
            } else {
                onRechazado?.(data);
            }
        } catch (err) {
            setError('No se pudo guardar el consentimiento: ' + err.message);
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div className="consent-overlay" role="dialog" aria-modal="true">
            <div className="consent-modal">
                <header className="consent-header">
                    <div>
                        <span className="consent-step-badge">Paso obligatorio previo</span>
                        <h2>Consentimiento Informado</h2>
                        <p>Terapias • Rehabilitar-C</p>
                    </div>
                    <button type="button" className="consent-close-btn" onClick={onClose}>
                        ✕
                    </button>
                </header>

                <form onSubmit={handleGuardar} className="consent-body-scroll">
                    <div className="consent-alert-banner">
                        Antes de iniciar la evaluación inicial, el paciente o su acudiente debe
                        leer y firmar este consentimiento informado.
                    </div>

                    {/* Datos del declarante (sin repetir inputs cuando firma el mismo paciente) */}
                    <div className="consent-card">
                        <div className="consent-patient-summary">
                            <div>
                                <span className="summary-label">Paciente</span>
                                <strong>{pacienteNombre}</strong>
                            </div>
                            <span className="summary-cc">C.C. {pacienteCedula}</span>
                        </div>

                        <div className="consent-grid-2">
                            <div className="consent-field">
                                <label>Firma en calidad de</label>
                                <select
                                    value={calidad}
                                    onChange={(e) => setCalidad(e.target.value)}
                                >
                                    <option value="paciente">El mismo paciente</option>
                                    <option value="acudiente">Acudiente / Representante</option>
                                </select>
                            </div>

                            <div className="consent-field">
                                <label>Cédula expedida en</label>
                                <input
                                    type="text"
                                    value={lugarExpedicion}
                                    onChange={(e) => setLugarExpedicion(e.target.value)}
                                    placeholder="Ej. Funza"
                                    required
                                />
                            </div>
                        </div>

                        {calidad === 'acudiente' && (
                            <div className="consent-grid-2">
                                <div className="consent-field">
                                    <label>Nombre del acudiente</label>
                                    <input
                                        type="text"
                                        value={acudienteNombre}
                                        onChange={(e) => setAcudienteNombre(e.target.value)}
                                        placeholder="Nombre completo"
                                        required
                                    />
                                </div>

                                <div className="consent-field">
                                    <label>C.C. del acudiente</label>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        value={acudienteCedula}
                                        onChange={(e) => setAcudienteCedula(e.target.value)}
                                        placeholder="Número de documento"
                                        required
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Texto legal del documento */}
                    <div className="consent-legal-text">
                        <p>
                            Yo, <strong>{firmanteNombreFinal || '____________________'}</strong>,
                            identificado(a) con C.C.{' '}
                            <strong>{firmanteCedulaFinal || '____________'}</strong> de{' '}
                            <strong>{lugarExpedicion || '______'}</strong>, en mi calidad de{' '}
                            <strong>{calidad === 'paciente' ? 'paciente' : 'acudiente'}</strong>
                            {calidad === 'acudiente' && (
                                <>
                                    {' '}
                                    del usuario <strong>{pacienteNombre}</strong> (C.C.{' '}
                                    <strong>{pacienteCedula}</strong>)
                                </>
                            )}
                            , autorizo a la empresa <strong>REHABILITAR-C</strong> para llevar a
                            cabo el proceso de evaluación y he sido informado del tratamiento que
                            se implementará, utilizando como herramientas:
                        </p>
                        <ul>
                            <li>
                                <strong>Modalidades cinéticas:</strong> Estiramientos,
                                fortalecimiento, movilidad articular, movilizaciones,
                                propiocepción, equilibrio, reeducación de la marcha, reeducación
                                muscular y sensitiva
                                <br></br>
                                <i>
                                    <u>(riesgos/efectos secundarios: fatiga muscular,
                                        dolor pos terapia y caídas).</u>
                                </i>
                            </li>
                            <li>
                                <strong>Modalidades terapéuticas:</strong> Electroterapia,
                                ultrasonido, masaje, crioterapia y termoterapia <br></br>
                                <i>
                                    <u>(riesgos/efectos
                                        secundarios: quemaduras, hematomas, eritemas y alergias)</u>
                                </i>
                            </li>
                            <li>
                                <strong>Beneficios:</strong> Acelera el metabolismo, promueve
                                procesos curativos, disminuye espasmos, mejora la circulación
                                linfática y sanguínea, facilita el transporte de oxígeno, relaja
                                músculos tensos, controla el dolor, favorece la recuperación
                                funcional y mejora la movilidad.
                            </li>
                        </ul>
                        <p>
                            En dichos procesos puede llegar a ser necesario que el paciente se
                            encuentre en ropa interior tanto en la examinación, evaluación y
                            tratamiento teniendo en cuenta el diagnóstico.
                        </p>
                        <p>
                            He comprendido las explicaciones que el/la terapeuta{' '}
                            <strong>{profesionalNombre}</strong>, identificado(a) con C.C.{' '}
                            <strong>{profesionalCedula}</strong>, me ha brindado y aclarado todas
                            las dudas planteadas, así como mi derecho a rechazar o abandonar la
                            sesión en cualquier momento.
                        </p>
                    </div>

                    {/* Selección Autorizo / No autorizo */}
                    <div className="consent-decision-group">
                        <button
                            type="button"
                            className={`decision-btn autorizo ${decision === 'autorizo' ? 'selected' : ''
                                }`}
                            onClick={() => setDecision('autorizo')}
                        >
                            {decision === 'autorizo' ? '☑' : '☐'} Autorizo el procedimiento
                        </button>

                        <button
                            type="button"
                            className={`decision-btn no-autorizo ${decision === 'no_autorizo' ? 'selected' : ''
                                }`}
                            onClick={() => setDecision('no_autorizo')}
                        >
                            {decision === 'no_autorizo' ? '☑' : '☐'} No autorizo
                        </button>
                    </div>

                    {/* Firma táctil del paciente o acudiente */}
                    <PadFirma
                        label={
                            calidad === 'paciente'
                                ? 'Firma del paciente'
                                : 'Firma del acudiente'
                        }
                        sublabel={`${firmanteNombreFinal} • C.C. ${firmanteCedulaFinal || '---'}`}
                        onChangeFirma={setFirmaPaciente}
                    />

                    {/* Firma del terapeuta: muestra la ya registrada en su perfil */}
                    {cargandoFirmaProf ? (
                        <div className="firma-box firma-readonly">
                            <small>Cargando firma registrada del terapeuta...</small>
                        </div>
                    ) : firmaTerapeutaGuardada ? (
                        <div className="firma-box firma-readonly">
                            <div className="firma-box-header">
                                <div>
                                    <strong>Firma y sello terapeuta</strong>
                                    <small>
                                        {profesionalNombre} • C.C. {profesionalCedula}
                                    </small>
                                </div>
                                <span className="firma-verificada-badge">Firma registrada</span>
                            </div>
                            <div className="firma-img-preview">
                                <img
                                    src={firmaTerapeutaGuardada}
                                    alt={`Firma de ${profesionalNombre}`}
                                />
                            </div>
                        </div>
                    ) : (
                        <PadFirma
                            label="Firma y sello terapeuta"
                            sublabel={`${profesionalNombre} • C.C. ${profesionalCedula}`}
                            onChangeFirma={setFirmaTerapeutaManual}
                        />
                    )}

                    {error && <p className="consent-error-msg">{error}</p>}

                    <div className="consent-footer-actions">
                        <button type="button" className="btn-consent-cancel" onClick={onClose}>
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            className="btn-consent-submit"
                            disabled={guardando || decision === 'no_autorizo'}
                        >
                            {guardando
                                ? 'Guardando...'
                                : decision === 'no_autorizo'
                                    ? 'No autorizado'
                                    : 'Firmar y continuar a Evaluación'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ConsentimientoInformadoModal;