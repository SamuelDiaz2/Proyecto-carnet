import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebaseConfig.js';
import { supabase } from '../../lib/supabaseClient.js';
import BottomNav from '../../components/side-menu/BottomNav.jsx';
import GuiaRapidaModal from '../../components/guia/GuiaRapidaModal.jsx';
import './perfil.css';

function Perfil() {
    const navigate = useNavigate();

    const cedulaUsuario = localStorage.getItem('usuarioCedula') || '';
    const [mostrarGuia, setMostrarGuia] = useState(false);
    const esAdmin = useMemo(
        () => cedulaUsuario === '1028862517' || cedulaUsuario === '1073519428',
        [cedulaUsuario]
    );

    const [perfil, setPerfil] = useState({
        nombre: localStorage.getItem('usuarioNombre') || 'Profesional',
        profesion: localStorage.getItem('usuarioProfesion') || 'Especialista',
        fotoURL: '',
        pinActualGuardado: '',
    });

    const [estadisticas, setEstadisticas] = useState({
        pacientesAsignados: 0,
        atencionesRealizadas: 0,
    });

    const [cargando, setCargando] = useState(true);
    const [mostrarCambioPin, setMostrarCambioPin] = useState(false);
    const [pinForm, setPinForm] = useState({
        actual: '',
        nuevo: '',
        confirmar: '',
    });
    const [guardandoPin, setGuardandoPin] = useState(false);
    const [mensajePin, setMensajePin] = useState({ tipo: '', texto: '' });

    useEffect(() => {
        const cargarDatosPerfil = async () => {
            if (!cedulaUsuario) {
                navigate('/login', { replace: true });
                return;
            }

            try {
                setCargando(true);

                // 1. Obtener datos actualizados desde Firestore (colección autorizados)
                let nombreActual = localStorage.getItem('usuarioNombre') || 'Profesional';
                let profesionActual = localStorage.getItem('usuarioProfesion') || 'Especialista';

                try {
                    const snap = await getDoc(doc(db, 'autorizados', cedulaUsuario));
                    if (snap.exists()) {
                        const data = snap.data();
                        nombreActual = data.nombre || nombreActual;
                        profesionActual = data.profesion || profesionActual;

                        localStorage.setItem('usuarioNombre', nombreActual);
                        localStorage.setItem('usuarioProfesion', profesionActual);

                        setPerfil({
                            nombre: nombreActual,
                            profesion: profesionActual,
                            fotoURL: data.fotoURL || '',
                            pinActualGuardado: String(data.pin || ''),
                        });
                    }
                } catch (firebaseErr) {
                    console.warn('Usando datos en caché local para el perfil:', firebaseErr.message);
                }

                // 2. Consultar métricas rápidas en Supabase
                const [{ count: totalPacientes }, { count: totalAtenciones }] = await Promise.all([
                    supabase
                        .from('pacientes')
                        .select('id', { count: 'exact', head: true })
                        .eq('profesional', nombreActual),
                    supabase
                        .from('evoluciones_atencion')
                        .select('id', { count: 'exact', head: true })
                        .eq('profesional_cedula', cedulaUsuario),
                ]);

                setEstadisticas({
                    pacientesAsignados: totalPacientes || 0,
                    atencionesRealizadas: totalAtenciones || 0,
                });
            } catch (err) {
                console.error('Error al cargar resumen del perfil:', err.message);
            } finally {
                setCargando(false);
            }
        };

        cargarDatosPerfil();
    }, [cedulaUsuario, navigate]);

    const handleCambiarPin = async (e) => {
        e.preventDefault();
        setMensajePin({ tipo: '', texto: '' });

        if (!navigator.onLine) {
            setMensajePin({
                tipo: 'error',
                texto: 'Necesitas conexión a internet para actualizar tu PIN.',
            });
            return;
        }

        if (perfil.pinActualGuardado && pinForm.actual.trim() !== perfil.pinActualGuardado) {
            setMensajePin({ tipo: 'error', texto: 'El PIN actual no es correcto.' });
            return;
        }

        if (pinForm.nuevo.trim().length < 4) {
            setMensajePin({
                tipo: 'error',
                texto: 'El nuevo PIN debe tener al menos 4 dígitos.',
            });
            return;
        }

        if (pinForm.nuevo.trim() !== pinForm.confirmar.trim()) {
            setMensajePin({ tipo: 'error', texto: 'Los nuevos PIN no coinciden.' });
            return;
        }

        try {
            setGuardandoPin(true);
            const nuevoPin = pinForm.nuevo.trim();

            await updateDoc(doc(db, 'autorizados', cedulaUsuario), {
                pin: nuevoPin,
            });

            setPerfil((prev) => ({ ...prev, pinActualGuardado: nuevoPin }));
            setPinForm({ actual: '', nuevo: '', confirmar: '' });
            setMensajePin({ tipo: 'exito', texto: 'PIN actualizado correctamente.' });
        } catch (err) {
            console.error('Error al actualizar PIN:', err);
            setMensajePin({
                tipo: 'error',
                texto: 'No se pudo actualizar el PIN. Intenta nuevamente.',
            });
        } finally {
            setGuardandoPin(false);
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('sesion');
        localStorage.removeItem('usuarioCedula');
        localStorage.removeItem('usuarioNombre');
        localStorage.removeItem('usuarioProfesion');
        window.dispatchEvent(new Event('app-session-change'));
        navigate('/login', { replace: true });
    };

    return (
        <section className="perfil-page">
            {/* Ocultamos el header superior aquí porque la tarjeta principal ya muestra el perfil */}
            <BottomNav mostrarHeader={false} />

            <div className="perfil-container">
                {/* Tarjeta Principal de Identidad */}
                <div className="perfil-hero-card">
                    <div className="perfil-avatar-wrapper">
                        {perfil.fotoURL ? (
                            <img
                                src={perfil.fotoURL}
                                alt={perfil.nombre}
                                className="perfil-avatar-img"
                            />
                        ) : (
                            <div className="perfil-avatar-fallback">
                                {perfil.nombre.charAt(0).toUpperCase()}
                            </div>
                        )}
                    </div>

                    <span className={`perfil-role-badge ${esAdmin ? 'admin' : 'especialista'}`}>
                        {esAdmin ? 'Administrador' : 'Especialista'}
                    </span>

                    <h1 className="perfil-nombre">{perfil.nombre}</h1>
                    <p className="perfil-especialidad">{perfil.profesion}</p>
                    <span className="perfil-cedula">C.C. {cedulaUsuario}</span>
                </div>

                {/* Indicadores Rápidos */}
                <div className="perfil-stats-grid">
                    <div className="perfil-stat-card">
                        <span className="perfil-stat-number">
                            {cargando ? '—' : estadisticas.pacientesAsignados}
                        </span>
                        <span className="perfil-stat-label">Pacientes asignados</span>
                    </div>

                    <div className="perfil-stat-card">
                        <span className="perfil-stat-number">
                            {cargando ? '—' : estadisticas.atencionesRealizadas}
                        </span>
                        <span className="perfil-stat-label">Sesiones registradas</span>
                    </div>
                </div>

                {/* Accesos Directos */}
                <div className="perfil-card-block">
                    <h2 className="perfil-block-title">Accesos rápidos</h2>

                    <button
                        type="button"
                        className="perfil-action-row"
                        onClick={() => navigate('/carnet')}
                    >
                        <span>Ver mi carnet digital</span>
                        <span className="perfil-chevron">›</span>
                    </button>

                    <button
                        type="button"
                        className="perfil-action-row"
                        onClick={() => navigate('/paciente')}
                    >
                        <span>Mis pacientes y evoluciones</span>
                        <span className="perfil-chevron">›</span>
                    </button>

                    {esAdmin && (
                        <button
                            type="button"
                            className="perfil-action-row"
                            onClick={() => navigate('/opciones')}
                        >
                            <span>Panel de administración</span>
                            <span className="perfil-chevron">›</span>
                        </button>
                    )}

                    <button
                        type="button"
                        className="perfil-action-row"
                        onClick={() => setMostrarGuia(true)}
                    >
                        <span>Guía rápida de uso</span>
                        <span>›</span>
                    </button>

                    {mostrarGuia && <GuiaRapidaModal onClose={() => setMostrarGuia(false)} />}
                </div>

                {/* Seguridad: Cambiar PIN */}
                <div className="perfil-card-block">
                    <button
                        type="button"
                        className="perfil-action-row"
                        onClick={() => {
                            setMostrarCambioPin(!mostrarCambioPin);
                            setMensajePin({ tipo: '', texto: '' });
                        }}
                    >
                        <span>Cambiar PIN de ingreso</span>
                        <span className="perfil-chevron">{mostrarCambioPin ? '⌄' : '›'}</span>
                    </button>

                    {mostrarCambioPin && (
                        <form onSubmit={handleCambiarPin} className="perfil-pin-form">
                            <div className="perfil-input-group">
                                <label htmlFor="pin-actual">PIN actual</label>
                                <input
                                    id="pin-actual"
                                    type="password"
                                    inputMode="numeric"
                                    maxLength={8}
                                    placeholder="••••"
                                    value={pinForm.actual}
                                    onChange={(e) =>
                                        setPinForm({ ...pinForm, actual: e.target.value })
                                    }
                                    required
                                />
                            </div>

                            <div className="perfil-input-group">
                                <label htmlFor="pin-nuevo">Nuevo PIN</label>
                                <input
                                    id="pin-nuevo"
                                    type="password"
                                    inputMode="numeric"
                                    maxLength={8}
                                    placeholder="Mínimo 4 dígitos"
                                    value={pinForm.nuevo}
                                    onChange={(e) =>
                                        setPinForm({ ...pinForm, nuevo: e.target.value })
                                    }
                                    required
                                />
                            </div>

                            <div className="perfil-input-group">
                                <label htmlFor="pin-confirmar">Confirmar nuevo PIN</label>
                                <input
                                    id="pin-confirmar"
                                    type="password"
                                    inputMode="numeric"
                                    maxLength={8}
                                    placeholder="Repite el nuevo PIN"
                                    value={pinForm.confirmar}
                                    onChange={(e) =>
                                        setPinForm({ ...pinForm, confirmar: e.target.value })
                                    }
                                    required
                                />
                            </div>

                            {mensajePin.texto && (
                                <p className={`perfil-pin-msg ${mensajePin.tipo}`}>
                                    {mensajePin.texto}
                                </p>
                            )}

                            <button
                                type="submit"
                                className="perfil-btn-guardar-pin"
                                disabled={guardandoPin}
                            >
                                {guardandoPin ? 'Guardando...' : 'Actualizar PIN'}
                            </button>
                        </form>
                    )}
                </div>

                {/* Cerrar Sesión */}
                <button
                    type="button"
                    className="perfil-btn-logout"
                    onClick={handleLogout}
                >
                    Cerrar sesión
                </button>
            </div>
        </section>
    );
}

export default Perfil;