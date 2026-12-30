import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { db } from '../../lib/firebaseConfig';
import { doc, getDoc } from 'firebase/firestore';
import SignatureCanvas from 'react-signature-canvas';
import datosEvaluacion from './evaluacion.json';
import datosEvolucion from './evolucion.json';
import './formularioevolucion.css';

function obtenerHoraActual() {
    return new Date().toTimeString().slice(0, 5);
}

function obtenerDatoPaciente(campo, datosPaciente) {
    if (campo.id === 'nombre_paciente' || campo.id.endsWith('_nombre_paciente')) {
        return datosPaciente.nombre;
    }

    if (campo.id === 'tipo_identificacion' || campo.id.endsWith('_tipo_identificacion')) {
        return datosPaciente.tipoIdentificacion;
    }

    if (campo.id === 'numero_identificacion' || campo.id.endsWith('_numero_identificacion')) {
        return datosPaciente.numeroIdentificacion;
    }

    return null;
}

function esHoraFinal(campo) {
    return campo.id === 'hora_final' || campo.id.endsWith('_hora_final');
}

function tieneDatoPaciente(campo, datosPaciente) {
    const dato = obtenerDatoPaciente(campo, datosPaciente);
    return dato !== null && dato !== undefined && dato !== '';
}

function FormularioEvolucion({ citaId, pacienteId, profesion, datosPaciente = {}, onCerrar, onGuardadoExitoso }) {
    const [formData, setFormData] = useState({});
    const [horaInicial] = useState(obtenerHoraActual);
    const [cargando, setCargando] = useState(false);
    const [verificando, setVerificando] = useState(true);
    const [esEvaluacionInicial, setEsEvaluacionInicial] = useState(true);
    const [firmaConfirmada, setFirmaConfirmada] = useState(false);

    const firmaRef = useRef({});

    useEffect(() => {
        const verificarHistorial = async () => {
            if (!pacienteId) {
                setVerificando(false);
                return;
            }

            try {
                setVerificando(true);

                const { count, error } = await supabase
                    .from('evoluciones_atencion')
                    .select('*', { count: 'exact', head: true })
                    .eq('paciente_id', pacienteId)
                    .neq('tipo_registro', 'consentimiento_informado');

                if (error) throw error;

                setEsEvaluacionInicial(count === 0);

            } catch (err) {
                alert("❌ Error al verificar historial:");
            } finally {
                setVerificando(false);
            }
        };

        verificarHistorial();
    }, [pacienteId]);

    const manejarCambio = (id, valor) => {
        setFormData(prev => ({ ...prev, [id]: valor }));
    };

    const limpiarFirma = () => {
        firmaRef.current.clear();
        setFirmaConfirmada(false);
        const nuevoFormData = { ...formData };
        delete nuevoFormData.firma_paciente;
        setFormData(nuevoFormData);
    };

    const confirmarFirma = () => {
        if (!firmaRef.current || firmaRef.current.isEmpty()) {
            alert("El lienzo de firma está vacío. Por favor, pida al paciente que firme.");
            return;
        }

        // Obtenemos directamente el lienzo, sin utilizar trim-canvas.
        const canvas = firmaRef.current.getCanvas();

        // Convertimos la firma en una imagen PNG Base64.
        const urlFirma = canvas.toDataURL('image/png');

        // Guardamos la firma dentro de formData.
        manejarCambio('firma_paciente', urlFirma);

        setFirmaConfirmada(true);
    };

    const guardarAtencion = async (e) => {
        e.preventDefault();

        if (!firmaConfirmada) {
            alert("Debe confirmar la firma del paciente antes de guardar el registro.");
            return;
        }

        try {
            setCargando(true);
            const datosFormulario = { ...formData };

            seccionesActuales.forEach((seccion) => {
                seccion.campos.forEach((campo) => {
                    const datoPaciente = obtenerDatoPaciente(campo, datosPaciente);

                    if (datoPaciente !== null && datoPaciente !== undefined && datoPaciente !== '') {
                        datosFormulario[campo.id] = datoPaciente;
                    }

                    if (campo.id === 'hora_inicial' || campo.id.endsWith('_hora_inicial')) {
                        datosFormulario[campo.id] = formData[campo.id] || horaInicial;
                    }

                    if (esHoraFinal(campo)) {
                        datosFormulario[campo.id] = obtenerHoraActual();
                    }
                });
            });

            const cedulaProfesional = localStorage.getItem("usuarioCedula") || "";

            if (!cedulaProfesional) {
                throw new Error("No se encontró la cédula del profesional.");
            }

            // Consultar los datos del profesional en Firebase.
            const profesionalRef = doc(db, "autorizados", cedulaProfesional);
            const profesionalSnap = await getDoc(profesionalRef);

            if (!profesionalSnap.exists()) {
                throw new Error("No se encontró el profesional en Firebase.");
            }

            const datosProfesional = profesionalSnap.data();
            const nombreProfesional = datosProfesional.nombre || "";

            if (!nombreProfesional) {
                throw new Error("El profesional no tiene un nombre registrado.");
            }

            const { error } = await supabase
                .from('evoluciones_atencion')
                .insert([
                    {
                        cita_id: citaId,
                        paciente_id: pacienteId,
                        profesional_cedula: cedulaProfesional,
                        profesional_nombre: nombreProfesional,
                        profesion_especialidad: profesion,
                        tipo_registro: esEvaluacionInicial ? 'evaluacion_inicial' : 'evolucion_seguimiento',
                        datos_formulario: datosFormulario
                    }
                ]);

            if (error) throw error;

            if (citaId) {
                await supabase
                    .from('citas')
                    .update({ estado: 'completada' })
                    .eq('id', citaId);
            }

            alert(esEvaluacionInicial ? "¡Evaluación inicial guardada con éxito!" : "¡Evolución guardada con éxito!");
            if (onGuardadoExitoso) onGuardadoExitoso();
            if (onCerrar) onCerrar();

        } catch (err) {
            console.error("Error al guardar:", err.message);
            alert("Error al guardar: " + err.message);
        } finally {
            setCargando(false);
        }
    };

    const claveProfesion = profesion
        ? profesion
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/\s+/g, "_")
            .trim()
        : "fonoaudiologia";

    const obtenerSeccionesEvolucion = (clave) => {
        // 1. Formato exclusivo para Psicología
        if (clave === "psicologia") {
            return datosEvolucion.evoluciones?.observaciones_clinicas || [];
        }

        // 2. Si coincide exactamente con una clave del JSON (fonoaudiologia, terapia_ocupacional, terapia_fisica)
        if (datosEvolucion.evoluciones?.[clave]) {
            return datosEvolucion.evoluciones[clave];
        }

        // 3. Variantes de fisioterapia (ej. "fisioterapia", "fisioterapia_con_terapia_respiratoria")
        if (clave.includes("fisioterapia")) {
            return datosEvolucion.evoluciones?.terapia_fisica || [];
        }

        // 4. Respaldo estándar para cualquier otra especialidad (nunca observaciones_clinicas)
        return (
            datosEvolucion.evoluciones?.terapia_fisica ||
            datosEvolucion.evoluciones?.fonoaudiologia ||
            []
        );
    };

    const obtenerSeccionesEvaluacion = (clave) => {
        if (datosEvaluacion.servicio?.[clave]) {
            return datosEvaluacion.servicio[clave];
        }

        if (clave.includes("respiratoria")) {
            return datosEvaluacion.servicio?.terapia_respiratoria || [];
        }

        if (clave.includes("fisioterapia")) {
            return datosEvaluacion.servicio?.terapia_fisica || [];
        }

        if (clave.includes("ocupacional")) {
            return datosEvaluacion.servicio?.terapia_fisica || [];
        }

        return datosEvaluacion.servicio?.fonoaudiologia || [];
    };

    const seccionesActuales = esEvaluacionInicial
        ? obtenerSeccionesEvaluacion(claveProfesion)
        : obtenerSeccionesEvolucion(claveProfesion);

    return (
        <div className="modal-overlay">
            <div className="modal-card">
                <div className="modal-header">
                    <div>
                        <h3>{esEvaluacionInicial ? 'Evaluación Inicial' : 'Evolución de Seguimiento'}</h3>
                        <span className="subtitulo-profesion">{profesion}</span>
                    </div>
                    <button className="btn-cerrar" onClick={onCerrar}>✕</button>
                </div>

                {verificando ? (
                    <div className="cargando-container">
                        <p>Verificando historial del paciente...</p>
                    </div>
                ) : (
                    <form onSubmit={guardarAtencion} className="evolucion-form">
                        <div className="contenedor-scroll-secciones">
                            {(datosPaciente.nombre ||
                                datosPaciente.tipoIdentificacion ||
                                datosPaciente.numeroIdentificacion) && (
                                    <div className="datos-paciente-existentes">
                                        <h4>Datos del paciente</h4>
                                        {datosPaciente.nombre && <p><strong>Nombre:</strong> {datosPaciente.nombre}</p>}
                                        {(datosPaciente.tipoIdentificacion || datosPaciente.numeroIdentificacion) && (
                                            <p>
                                                <strong>Identificación:</strong>{' '}
                                                {[datosPaciente.tipoIdentificacion, datosPaciente.numeroIdentificacion]
                                                    .filter(Boolean)
                                                    .join(' ')}
                                            </p>
                                        )}
                                    </div>
                                )}
                            {seccionesActuales.map((seccion, index) => (
                                <div key={index} className="seccion-bloque">
                                    <h4 className="titulo-seccion-json">{seccion.titulo}</h4>
                                    <div className="campos-grid">
                                        {seccion.campos.map((campo) => {
                                            if (esHoraFinal(campo) || tieneDatoPaciente(campo, datosPaciente)) {
                                                return null;
                                            }

                                            return (
                                                <div key={campo.id} className="form-group">
                                                    <label>{campo.label}</label>
                                                    {campo.id === 'hora_inicial' || campo.id.endsWith('_hora_inicial') ? (
                                                        <input type="time" value={formData[campo.id] || horaInicial} readOnly />
                                                    ) : campo.tipo === 'select' ? (
                                                        <select onChange={(e) => manejarCambio(campo.id, e.target.value)} defaultValue="">
                                                            <option value="" disabled>Seleccione...</option>
                                                            {campo.opciones.map((op, i) => (
                                                                <option key={i} value={op}>{op}</option>
                                                            ))}
                                                        </select>
                                                    ) : campo.tipo === 'textarea' ? (
                                                        <textarea placeholder="Escribe aquí..." onChange={(e) => manejarCambio(campo.id, e.target.value)} />
                                                    ) : (
                                                        <input type={campo.tipo} onChange={(e) => manejarCambio(campo.id, e.target.value)} />
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}

                            <div className="firma-seccion-bloque">
                                <h4 className="titulo-seccion-json">Firma del Paciente</h4>
                                <div className={`firma-canvas-container ${firmaConfirmada ? 'firma-bloqueada' : ''}`}>
                                    <SignatureCanvas
                                        ref={firmaRef}
                                        canvasProps={{ className: 'firma-canvas' }}
                                    />
                                    {firmaConfirmada && (
                                        <div className="firma-overlay-confirmada">
                                            <span>✓ Firma capturada</span>
                                        </div>
                                    )}
                                </div>
                                <div className="firma-acciones">
                                    <button
                                        type="button"
                                        className="btn-limpiar-firma"
                                        onClick={limpiarFirma}
                                    >
                                        Limpiar Lienzo
                                    </button>
                                    <button
                                        type="button"
                                        className="btn-confirmar-firma"
                                        onClick={confirmarFirma}
                                        disabled={firmaConfirmada}
                                    >
                                        {firmaConfirmada ? 'Firma Confirmada' : 'Confirmar Firma'}
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="modal-actions">
                            <button type="button" className="btn-secundario" onClick={onCerrar}>Cancelar</button>
                            <button
                                type="submit"
                                className="btn-guardar"
                                disabled={cargando || !firmaConfirmada}
                            >
                                {cargando ? 'Guardando...' : (citaId ? 'Guardar y Finalizar Cita' : 'Guardar')}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}

export default FormularioEvolucion;