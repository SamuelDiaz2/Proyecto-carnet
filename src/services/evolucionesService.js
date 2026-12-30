
import { supabase } from '../lib/supabaseClient';

// Obtener los identificadores de pacientes que tienen evoluciones.
export const obtenerEvoluciones = async () => {
    const { data, error } = await supabase
        .from('evoluciones_atencion')
        .select('paciente_id, tipo_registro, datos_formulario, created_at')
        .neq('tipo_registro', 'consentimiento_informado');

    if (error) throw error;

    return data || [];
};

// funcion para obtener el consentimiento informado de un paciente
export default async function obtenerConsentimientoPaciente(pacienteId) {
    const { data, error } = await supabase
        .from("evoluciones_atencion")
        .select("*")
        .eq("paciente_id", pacienteId)
        .eq("tipo_registro", "consentimiento_informado")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

    if (error) throw error;
    return data;
}

// Contar los registros de un paciente.
export const contarEvolucionesPaciente = async (pacienteId) => {
    const { count, error } = await supabase
        .from('evoluciones_atencion')
        .select('*', { count: 'exact', head: true })
        .eq('paciente_id', pacienteId)
        .neq('tipo_registro', 'consentimiento_informado'); // Excluir registros de consentimiento informado

    if (error) throw error;

    return count || 0;
};

export const obtenerRegistrosPaciente = async (pacienteId) => {
    const { data, error } = await supabase
        .from('evoluciones_atencion')
        .select(`
            id,
            paciente_id,
            profesional_cedula,
            profesional_nombre,
            profesion_especialidad,
            datos_formulario,
            created_at,
            tipo_registro
        `)
        .eq('paciente_id', pacienteId)
        .neq('tipo_registro', 'consentimiento_informado') // Excluir registros de consentimiento informado
        .order('created_at', { ascending: false });

    if (error) throw error;

    return data || [];
};
