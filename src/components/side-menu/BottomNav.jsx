import React, { useMemo, useEffect, useRef } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import UseAnimations from 'react-useanimations';
import bookmark from 'react-useanimations/lib/creditCard';
import calendar from 'react-useanimations/lib/users';
import activity from 'react-useanimations/lib/activity';
import settings from 'react-useanimations/lib/tool';
import user from 'react-useanimations/lib/user';
import './bottom-nav.css';

const SELECTOR_CONTENIDO =
    '.citas-container, .pacientes-main-layout, .perfil-container, .carnet-container, .opciones-container';

function obtenerContenedorAnimable() {
    const porClase = document.querySelector(SELECTOR_CONTENIDO);
    if (porClase) return porClase;

    const nav = document.querySelector('.bottom-nav-wrapper');
    if (nav && nav.parentElement) {
        return Array.from(nav.parentElement.children).find((el) => el !== nav);
    }
    return null;
}

const BottomNav = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const gestureRef = useRef({
        startX: 0,
        startY: 0,
        lastX: 0,
        startTime: 0,
        locked: null, // 'horizontal' | 'vertical' | null
        valido: false,
        contenedor: null,
    });

    const { admin } = useMemo(() => {
        const cedula = localStorage.getItem('usuarioCedula');
        return {
            admin: cedula === '1028862517' || cedula === '1073519428',
        };
    }, []);

    const navItems = useMemo(
        () => [
            { to: '/carnet', label: 'Carnet', icon: bookmark },
            { to: '/citas', label: 'Pacientes', icon: calendar },
            { to: '/paciente', label: 'Mis Pacientes', icon: activity },
            ...(admin ? [{ to: '/opciones', label: 'Admin', icon: settings }] : []),
            { to: '/perfil', label: 'Perfil', icon: user },
        ],
        [admin]
    );

    // Animación horizontal al entrar a la nueva pestaña
    useEffect(() => {
        const el = obtenerContenedorAnimable();
        if (!el) return;

        el.style.transform = '';
        el.style.transition = '';
        el.classList.remove('swipe-enter-left', 'swipe-enter-right');

        const dir = location.state?.swipeDir;
        if (dir === 'left' || dir === 'right') {
            void el.offsetWidth;
            el.classList.add(dir === 'left' ? 'swipe-enter-left' : 'swipe-enter-right');
        }
    }, [location.pathname, location.state]);

    // Seguimiento táctil del dedo y cambio de vista
    useEffect(() => {
        const obtenerIndiceActual = () =>
            navItems.findIndex((item) => item.to === location.pathname);

        const handleTouchStart = (e) => {
            if (e.touches.length > 1) return;

            const hayModalAbierto =
                document.body.style.overflow === 'hidden' ||
                document.querySelector(
                    '.modal-overlay, .historial-overlay, .reasignacion-overlay, [role="dialog"]'
                );

            if (
                hayModalAbierto ||
                e.target.closest('canvas, input, textarea, select, [data-no-swipe]')
            ) {
                gestureRef.current.valido = false;
                return;
            }

            const touch = e.touches[0];
            const ancho = window.innerWidth;
            const enZonaSegura = touch.clientX > 20 && touch.clientX < ancho - 20;

            gestureRef.current = {
                startX: touch.clientX,
                startY: touch.clientY,
                lastX: touch.clientX,
                startTime: Date.now(),
                locked: null,
                valido: enZonaSegura,
                contenedor: obtenerContenedorAnimable(),
            };
        };

        const handleTouchMove = (e) => {
            const g = gestureRef.current;
            if (!g.valido || e.touches.length > 1) return;

            const touch = e.touches[0];
            const dx = touch.clientX - g.startX;
            const dy = touch.clientY - g.startY;
            g.lastX = touch.clientX;

            if (g.locked === null) {
                if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
                g.locked = Math.abs(dx) > Math.abs(dy) * 1.1 ? 'horizontal' : 'vertical';
            }

            if (g.locked !== 'horizontal' || !g.contenedor) return;

            const indice = obtenerIndiceActual();
            if (indice === -1) return;

            const enBordeIzquierdo = indice === 0 && dx > 0;
            const enBordeDerecho = indice === navItems.length - 1 && dx < 0;

            // Resistencia elástica en los extremos; seguimiento suave en el resto
            const factor = enBordeIzquierdo || enBordeDerecho ? 0.16 : 0.48;
            const desplazamiento = Math.max(-150, Math.min(150, dx * factor));

            g.contenedor.style.transition = 'none';
            g.contenedor.style.transform = `translate3d(${desplazamiento}px, 0, 0)`;
        };

        const handleTouchEnd = () => {
            const g = gestureRef.current;
            if (!g.valido) return;
            g.valido = false;

            const dx = g.lastX - g.startX;
            const duracion = Date.now() - g.startTime;

            if (g.locked !== 'horizontal') return;

            const indiceActual = obtenerIndiceActual();
            const esSwipeValido =
                Math.abs(dx) > 55 || (Math.abs(dx) > 30 && duracion < 250);

            if (esSwipeValido && indiceActual !== -1) {
                if (dx < 0 && indiceActual < navItems.length - 1) {
                    navigate(navItems[indiceActual + 1].to, {
                        state: { swipeDir: 'left' },
                    });
                    return;
                }
                if (dx > 0 && indiceActual > 0) {
                    navigate(navItems[indiceActual - 1].to, {
                        state: { swipeDir: 'right' },
                    });
                    return;
                }
            }

            if (g.contenedor) {
                g.contenedor.style.transition =
                    'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)';
                g.contenedor.style.transform = 'translate3d(0, 0, 0)';
            }
        };

        window.addEventListener('touchstart', handleTouchStart, { passive: true });
        window.addEventListener('touchmove', handleTouchMove, { passive: true });
        window.addEventListener('touchend', handleTouchEnd, { passive: true });

        return () => {
            window.removeEventListener('touchstart', handleTouchStart);
            window.removeEventListener('touchmove', handleTouchMove);
            window.removeEventListener('touchend', handleTouchEnd);
        };
    }, [location.pathname, navItems, navigate]);

    useEffect(() => {
        document.body.classList.add('has-bottom-nav');
        return () => {
            document.body.classList.remove('has-bottom-nav');
        };
    }, []);

    return (
        <nav className="bottom-nav-wrapper" aria-label="Navegación principal">
            <div className="bottom-nav-pill">
                {navItems.map(({ to, label, icon }) => (
                    <NavLink
                        key={to}
                        to={to}
                        className={({ isActive }) =>
                            `bottom-nav-item ${isActive ? 'active' : ''}`
                        }
                    >
                        {({ isActive }) => (
                            <UseAnimations
                                animation={icon}
                                size={22}
                                strokeColor="currentColor"
                                autoplay={isActive}
                                render={(eventProps, animationProps) => (
                                    <div
                                        {...eventProps}
                                        className="bottom-nav-inner"
                                    >
                                        <span className="bottom-nav-icon">
                                            <div {...animationProps} />
                                        </span>
                                        <span className="bottom-nav-label">
                                            {label}
                                        </span>
                                    </div>
                                )}
                            />
                        )}
                    </NavLink>
                ))}
            </div>
        </nav>
    );
};

export default BottomNav;