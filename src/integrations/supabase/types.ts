export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      agenda_dias_disponibilidad: {
        Row: {
          actualizado_por: string | null
          disponible: boolean
          fecha: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actualizado_por?: string | null
          disponible?: boolean
          fecha: string
          updated_at?: string
        }
        Update: {
          actualizado_por?: string | null
          disponible?: boolean
          fecha?: string
          updated_at?: string
        }
        Relationships: []
      }
      agenda_eventos: {
        Row: {
          activo: boolean
          creado_por: string
          created_at: string
          descripcion: string | null
          fin_at: string
          id: string
          inicio_at: string
          tipo: string
          titulo: string
          todo_el_dia: boolean
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          creado_por: string
          created_at?: string
          descripcion?: string | null
          fin_at: string
          id?: string
          inicio_at: string
          tipo?: string
          titulo: string
          todo_el_dia?: boolean
        }
        Update: {
          activo?: boolean
          creado_por?: string
          created_at?: string
          descripcion?: string | null
          fin_at?: string
          id?: string
          inicio_at?: string
          tipo?: string
          titulo?: string
          todo_el_dia?: boolean
        }
        Relationships: []
      }
      agenda_horarios: {
        Row: {
          activo: boolean
          creado_por: string
          created_at: string
          fin_at: string
          id: string
          inicio_at: string
          invitacion_descripcion: string | null
          invitacion_titulo: string | null
          invitacion_url: string | null
          solicitud_demo_id: string | null
          zona_horaria: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          creado_por: string
          created_at?: string
          fin_at: string
          id?: string
          inicio_at: string
          invitacion_descripcion?: string | null
          invitacion_titulo?: string | null
          invitacion_url?: string | null
          solicitud_demo_id?: string | null
          zona_horaria?: string
        }
        Update: {
          activo?: boolean
          creado_por?: string
          created_at?: string
          fin_at?: string
          id?: string
          inicio_at?: string
          invitacion_descripcion?: string | null
          invitacion_titulo?: string | null
          invitacion_url?: string | null
          solicitud_demo_id?: string | null
          zona_horaria?: string
        }
        Relationships: [
          {
            foreignKeyName: "agenda_horarios_solicitud_demo_id_fkey"
            columns: ["solicitud_demo_id"]
            isOneToOne: false
            referencedRelation: "solicitudes_demo"
            referencedColumns: ["id"]
          },
        ]
      }
      agenda_reservas: {
        Row: {
          created_at: string
          descripcion: string | null
          enlace_reunion: string | null
          estado: string
          gestionado_por: string | null
          horario_id: string
          id: string
          nota_administrador: string | null
          participante_id: string | null
          solicitante_id: string
          tema: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descripcion?: string | null
          enlace_reunion?: string | null
          estado?: string
          gestionado_por?: string | null
          horario_id: string
          id?: string
          nota_administrador?: string | null
          participante_id?: string | null
          solicitante_id: string
          tema: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          descripcion?: string | null
          enlace_reunion?: string | null
          estado?: string
          gestionado_por?: string | null
          horario_id?: string
          id?: string
          nota_administrador?: string | null
          participante_id?: string | null
          solicitante_id?: string
          tema?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agenda_reservas_horario_id_fkey"
            columns: ["horario_id"]
            isOneToOne: false
            referencedRelation: "agenda_horarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_reservas_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      archivos_digitales_marketplace: {
        Row: {
          archivos_adjuntos: NonNullable<Json>
          bucket_archivo: string
          bytes_archivo: number | null
          categoria: string
          created_at: string
          descripcion: string
          estado: string
          formatos: string[]
          id: string
          imagen_portada_url: string | null
          moneda: string
          nombre_archivo: string
          oferta_activa: boolean
          oferta_desde: string | null
          oferta_hasta: string | null
          participante_id: string
          precio: number
          precio_oferta: number | null
          ruta_archivo: string
          titulo: string
          updated_at: string
          vendedor_usuario_id: string
        }
        ComputedFields: never
        Insert: {
          archivos_adjuntos?: NonNullable<Json>
          bucket_archivo?: string
          bytes_archivo?: number | null
          categoria?: string
          created_at?: string
          descripcion?: string
          estado?: string
          formatos: string[]
          id?: string
          imagen_portada_url?: string | null
          moneda?: string
          nombre_archivo: string
          oferta_activa?: boolean
          oferta_desde?: string | null
          oferta_hasta?: string | null
          participante_id: string
          precio: number
          precio_oferta?: number | null
          ruta_archivo: string
          titulo: string
          updated_at?: string
          vendedor_usuario_id: string
        }
        Update: {
          archivos_adjuntos?: NonNullable<Json>
          bucket_archivo?: string
          bytes_archivo?: number | null
          categoria?: string
          created_at?: string
          descripcion?: string
          estado?: string
          formatos?: string[]
          id?: string
          imagen_portada_url?: string | null
          moneda?: string
          nombre_archivo?: string
          oferta_activa?: boolean
          oferta_desde?: string | null
          oferta_hasta?: string | null
          participante_id?: string
          precio?: number
          precio_oferta?: number | null
          ruta_archivo?: string
          titulo?: string
          updated_at?: string
          vendedor_usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "archivos_digitales_marketplace_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_afiliado_atribuciones: {
        Row: {
          afiliado_id: string
          atribuido_en: string
          created_at: string
          id: string
          referido_id: string
          referido_user_id: string
        }
        ComputedFields: never
        Insert: {
          afiliado_id: string
          atribuido_en?: string
          created_at?: string
          id?: string
          referido_id: string
          referido_user_id: string
        }
        Update: {
          afiliado_id?: string
          atribuido_en?: string
          created_at?: string
          id?: string
          referido_id?: string
          referido_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_afiliado_atribuciones_afiliado_id_fkey"
            columns: ["afiliado_id"]
            isOneToOne: false
            referencedRelation: "aurum_afiliados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aurum_afiliado_atribuciones_referido_id_fkey"
            columns: ["referido_id"]
            isOneToOne: true
            referencedRelation: "aurum_afiliado_referidos"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_afiliado_comisiones: {
        Row: {
          afiliado_id: string
          creada_en: string
          estado: string
          id: string
          importe_pen: number
          pago_id: string
          revertida_en: string | null
        }
        ComputedFields: never
        Insert: {
          afiliado_id: string
          creada_en?: string
          estado?: string
          id?: string
          importe_pen?: number
          pago_id: string
          revertida_en?: string | null
        }
        Update: {
          afiliado_id?: string
          creada_en?: string
          estado?: string
          id?: string
          importe_pen?: number
          pago_id?: string
          revertida_en?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aurum_afiliado_comisiones_afiliado_id_fkey"
            columns: ["afiliado_id"]
            isOneToOne: false
            referencedRelation: "aurum_afiliados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aurum_afiliado_comisiones_pago_id_fkey"
            columns: ["pago_id"]
            isOneToOne: true
            referencedRelation: "aurum_formacion_pagos"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_afiliado_movimientos: {
        Row: {
          afiliado_id: string
          comision_id: string | null
          creado_en: string
          descripcion: string | null
          id: string
          importe_pen: number
          retiro_id: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          afiliado_id: string
          comision_id?: string | null
          creado_en?: string
          descripcion?: string | null
          id?: string
          importe_pen: number
          retiro_id?: string | null
          tipo: string
        }
        Update: {
          afiliado_id?: string
          comision_id?: string | null
          creado_en?: string
          descripcion?: string | null
          id?: string
          importe_pen?: number
          retiro_id?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_afiliado_movimientos_afiliado_id_fkey"
            columns: ["afiliado_id"]
            isOneToOne: false
            referencedRelation: "aurum_afiliados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aurum_afiliado_movimientos_comision_id_fkey"
            columns: ["comision_id"]
            isOneToOne: false
            referencedRelation: "aurum_afiliado_comisiones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aurum_movimiento_retiro_fk"
            columns: ["retiro_id"]
            isOneToOne: false
            referencedRelation: "aurum_afiliado_retiros"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_afiliado_premios_dominio: {
        Row: {
          afiliado_id: string
          created_at: string
          dominio: string | null
          entregado_en: string | null
          estado: string
          id: string
          observaciones: string | null
          revisado_en: string | null
          revisado_por: string | null
          solicitado_en: string
          updated_at: string
          vence_en: string | null
        }
        ComputedFields: never
        Insert: {
          afiliado_id: string
          created_at?: string
          dominio?: string | null
          entregado_en?: string | null
          estado?: string
          id?: string
          observaciones?: string | null
          revisado_en?: string | null
          revisado_por?: string | null
          solicitado_en?: string
          updated_at?: string
          vence_en?: string | null
        }
        Update: {
          afiliado_id?: string
          created_at?: string
          dominio?: string | null
          entregado_en?: string | null
          estado?: string
          id?: string
          observaciones?: string | null
          revisado_en?: string | null
          revisado_por?: string | null
          solicitado_en?: string
          updated_at?: string
          vence_en?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aurum_afiliado_premios_dominio_afiliado_id_fkey"
            columns: ["afiliado_id"]
            isOneToOne: false
            referencedRelation: "aurum_afiliados"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_afiliado_referidos: {
        Row: {
          afiliado_id: string
          created_at: string
          id: string
          primera_visita_en: string
          vence_en: string
          visitante_hash: string
        }
        ComputedFields: never
        Insert: {
          afiliado_id: string
          created_at?: string
          id?: string
          primera_visita_en?: string
          vence_en: string
          visitante_hash: string
        }
        Update: {
          afiliado_id?: string
          created_at?: string
          id?: string
          primera_visita_en?: string
          vence_en?: string
          visitante_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_afiliado_referidos_afiliado_id_fkey"
            columns: ["afiliado_id"]
            isOneToOne: false
            referencedRelation: "aurum_afiliados"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_afiliado_retiros: {
        Row: {
          afiliado_id: string
          estado: string
          id: string
          importe_pen: number
          metodo_pago: string | null
          observaciones: string | null
          referencia_pago: string | null
          resuelto_en: string | null
          resuelto_por: string | null
          solicitado_en: string
          titular_pago: string | null
        }
        ComputedFields: never
        Insert: {
          afiliado_id: string
          estado?: string
          id?: string
          importe_pen: number
          metodo_pago?: string | null
          observaciones?: string | null
          referencia_pago?: string | null
          resuelto_en?: string | null
          resuelto_por?: string | null
          solicitado_en?: string
          titular_pago?: string | null
        }
        Update: {
          afiliado_id?: string
          estado?: string
          id?: string
          importe_pen?: number
          metodo_pago?: string | null
          observaciones?: string | null
          referencia_pago?: string | null
          resuelto_en?: string | null
          resuelto_por?: string | null
          solicitado_en?: string
          titular_pago?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aurum_afiliado_retiros_afiliado_id_fkey"
            columns: ["afiliado_id"]
            isOneToOne: false
            referencedRelation: "aurum_afiliados"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_afiliados: {
        Row: {
          aprobado_en: string | null
          aprobado_por: string | null
          codigo: string
          created_at: string
          estado: string
          id: string
          participante_id: string | null
          tipo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aprobado_en?: string | null
          aprobado_por?: string | null
          codigo: string
          created_at?: string
          estado?: string
          id?: string
          participante_id?: string | null
          tipo: string
          updated_at?: string
          user_id: string
        }
        Update: {
          aprobado_en?: string | null
          aprobado_por?: string | null
          codigo?: string
          created_at?: string
          estado?: string
          id?: string
          participante_id?: string | null
          tipo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_afiliados_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_afiliados_config: {
        Row: {
          comision_pen: number
          id: boolean
          precio_curso_usd: number
          retiro_minimo_pen: number
          updated_at: string
          ventana_atribucion_dias: number
        }
        ComputedFields: never
        Insert: {
          comision_pen?: number
          id?: boolean
          precio_curso_usd?: number
          retiro_minimo_pen?: number
          updated_at?: string
          ventana_atribucion_dias?: number
        }
        Update: {
          comision_pen?: number
          id?: boolean
          precio_curso_usd?: number
          retiro_minimo_pen?: number
          updated_at?: string
          ventana_atribucion_dias?: number
        }
        Relationships: []
      }
      aurum_ai_credit_lots: {
        Row: {
          created_at: string
          credits_consumed: number
          credits_granted: number
          credits_reserved: number
          expires_at: string | null
          id: string
          reference_id: string | null
          source: string
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits_consumed?: number
          credits_granted: number
          credits_reserved?: number
          expires_at?: string | null
          id?: string
          reference_id?: string | null
          source: string
          wallet_id: string
        }
        Update: {
          created_at?: string
          credits_consumed?: number
          credits_granted?: number
          credits_reserved?: number
          expires_at?: string | null
          id?: string
          reference_id?: string | null
          source?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_ai_credit_lots_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "aurum_ai_wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_ai_packages: {
        Row: {
          active: boolean
          created_at: string
          credits: number
          id: string
          name: string
          price_usd: number
          validity_days: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          credits: number
          id?: string
          name: string
          price_usd: number
          validity_days: number
        }
        Update: {
          active?: boolean
          created_at?: string
          credits?: number
          id?: string
          name?: string
          price_usd?: number
          validity_days?: number
        }
        Relationships: []
      }
      aurum_ai_provider_usage: {
        Row: {
          cost_usd: number | null
          created_at: string
          id: string
          provider: string
          provider_credits: number
          provider_model: string | null
          task_id: string | null
          usage_metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          cost_usd?: number | null
          created_at?: string
          id?: string
          provider?: string
          provider_credits?: number
          provider_model?: string | null
          task_id?: string | null
          usage_metadata?: NonNullable<Json>
        }
        Update: {
          cost_usd?: number | null
          created_at?: string
          id?: string
          provider?: string
          provider_credits?: number
          provider_model?: string | null
          task_id?: string | null
          usage_metadata?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "aurum_ai_provider_usage_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "aurum_ai_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_ai_tasks: {
        Row: {
          completed_at: string | null
          created_at: string
          credits_charged: number
          credits_reserved: number
          error_code: string | null
          generation_type: string
          id: string
          participante_id: string
          provider: string
          provider_task_id: string | null
          result_metadata: NonNullable<Json>
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          credits_charged?: number
          credits_reserved?: number
          error_code?: string | null
          generation_type: string
          id?: string
          participante_id: string
          provider?: string
          provider_task_id?: string | null
          result_metadata?: NonNullable<Json>
          status?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          credits_charged?: number
          credits_reserved?: number
          error_code?: string | null
          generation_type?: string
          id?: string
          participante_id?: string
          provider?: string
          provider_task_id?: string | null
          result_metadata?: NonNullable<Json>
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_ai_tasks_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_ai_transactions: {
        Row: {
          created_at: string
          credits: number
          description: string | null
          id: string
          idempotency_key: string | null
          lot_id: string | null
          task_id: string | null
          transaction_type: string
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits: number
          description?: string | null
          id?: string
          idempotency_key?: string | null
          lot_id?: string | null
          task_id?: string | null
          transaction_type: string
          wallet_id: string
        }
        Update: {
          created_at?: string
          credits?: number
          description?: string | null
          id?: string
          idempotency_key?: string | null
          lot_id?: string | null
          task_id?: string | null
          transaction_type?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_ai_transactions_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "aurum_ai_credit_lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aurum_ai_transactions_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "aurum_ai_wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_ai_wallets: {
        Row: {
          created_at: string
          id: string
          participante_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          participante_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          participante_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_ai_wallets_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: true
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_analytics_events: {
        Row: {
          created_at: string
          event_name: string
          id: string
          metadata: NonNullable<Json>
          path: string
          referrer: string | null
          session_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_name: string
          id?: string
          metadata?: NonNullable<Json>
          path: string
          referrer?: string | null
          session_id: string
        }
        Update: {
          created_at?: string
          event_name?: string
          id?: string
          metadata?: NonNullable<Json>
          path?: string
          referrer?: string | null
          session_id?: string
        }
        Relationships: []
      }
      aurum_board_notes: {
        Row: {
          categoria: string
          color: string
          contenido: string
          created_at: string
          estado: string
          fecha_recordatorio: string | null
          fijada: boolean
          id: string
          participante_id: string
          posicion_x: number
          posicion_y: number
          sede_id: string | null
          titulo: string
          updated_at: string
          user_id: string
          visibilidad: string
        }
        ComputedFields: never
        Insert: {
          categoria?: string
          color?: string
          contenido?: string
          created_at?: string
          estado?: string
          fecha_recordatorio?: string | null
          fijada?: boolean
          id?: string
          participante_id: string
          posicion_x?: number
          posicion_y?: number
          sede_id?: string | null
          titulo?: string
          updated_at?: string
          user_id: string
          visibilidad?: string
        }
        Update: {
          categoria?: string
          color?: string
          contenido?: string
          created_at?: string
          estado?: string
          fecha_recordatorio?: string | null
          fijada?: boolean
          id?: string
          participante_id?: string
          posicion_x?: number
          posicion_y?: number
          sede_id?: string | null
          titulo?: string
          updated_at?: string
          user_id?: string
          visibilidad?: string
        }
        Relationships: []
      }
      aurum_camera_calibration_global: {
        Row: {
          calibration_data: NonNullable<Json>
          id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          calibration_data?: NonNullable<Json>
          id?: number
          updated_at?: string
        }
        Update: {
          calibration_data?: NonNullable<Json>
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      aurum_catalogo_cuotas_especiales: {
        Row: {
          activo: boolean
          actualizado_en: string
          creado_en: string
          creado_por: string | null
          motivo: string
          participante_id: string
          productos_catalogo_max: number
          vigencia_hasta: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          actualizado_en?: string
          creado_en?: string
          creado_por?: string | null
          motivo: string
          participante_id: string
          productos_catalogo_max: number
          vigencia_hasta?: string | null
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          creado_en?: string
          creado_por?: string | null
          motivo?: string
          participante_id?: string
          productos_catalogo_max?: number
          vigencia_hasta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aurum_catalogo_cuotas_especiales_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: true
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_catalogo_productos_eventos: {
        Row: {
          created_at: string
          dia_utc: string
          id: string
          participante_id: string
          producto_id: string
          tipo: string
          visitante_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dia_utc?: string
          id?: string
          participante_id: string
          producto_id: string
          tipo: string
          visitante_key: string
        }
        Update: {
          created_at?: string
          dia_utc?: string
          id?: string
          participante_id?: string
          producto_id?: string
          tipo?: string
          visitante_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_catalogo_productos_eventos_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aurum_catalogo_productos_eventos_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "catalogo_productos"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_community_activity: {
        Row: {
          activity_type: string
          actor_name: string
          created_at: string
          created_by: string | null
          dedupe_key: string | null
          id: string
          is_public: boolean
          metadata: NonNullable<Json>
          participante_id: string | null
          summary: string | null
          target_url: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          activity_type: string
          actor_name: string
          created_at?: string
          created_by?: string | null
          dedupe_key?: string | null
          id?: string
          is_public?: boolean
          metadata?: NonNullable<Json>
          participante_id?: string | null
          summary?: string | null
          target_url?: string | null
          title: string
        }
        Update: {
          activity_type?: string
          actor_name?: string
          created_at?: string
          created_by?: string | null
          dedupe_key?: string | null
          id?: string
          is_public?: boolean
          metadata?: NonNullable<Json>
          participante_id?: string | null
          summary?: string | null
          target_url?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_community_activity_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_community_stats: {
        Row: {
          display_order: number
          is_public: boolean
          label: string
          metric_key: string
          prefix: string | null
          suffix: string | null
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          display_order?: number
          is_public?: boolean
          label: string
          metric_key: string
          prefix?: string | null
          suffix?: string | null
          updated_at?: string
          value?: number
        }
        Update: {
          display_order?: number
          is_public?: boolean
          label?: string
          metric_key?: string
          prefix?: string | null
          suffix?: string | null
          updated_at?: string
          value?: number
        }
        Relationships: []
      }
      aurum_comunicacion_global: {
        Row: {
          alerta_autorizacion_produccion_activa: boolean
          id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alerta_autorizacion_produccion_activa?: boolean
          id?: number
          updated_at?: string
        }
        Update: {
          alerta_autorizacion_produccion_activa?: boolean
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      aurum_comunicados: {
        Row: {
          activo: boolean
          audiencia: string
          created_at: string
          created_by: string | null
          etiqueta_boton: string | null
          id: string
          imagen_url: string | null
          inicia_en: string | null
          mensaje: string
          termina_en: string | null
          tipo: string
          titulo: string
          updated_at: string
          url_boton: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          audiencia?: string
          created_at?: string
          created_by?: string | null
          etiqueta_boton?: string | null
          id?: string
          imagen_url?: string | null
          inicia_en?: string | null
          mensaje: string
          termina_en?: string | null
          tipo?: string
          titulo: string
          updated_at?: string
          url_boton?: string | null
        }
        Update: {
          activo?: boolean
          audiencia?: string
          created_at?: string
          created_by?: string | null
          etiqueta_boton?: string | null
          id?: string
          imagen_url?: string | null
          inicia_en?: string | null
          mensaje?: string
          termina_en?: string | null
          tipo?: string
          titulo?: string
          updated_at?: string
          url_boton?: string | null
        }
        Relationships: []
      }
      aurum_directorio_interacciones: {
        Row: {
          created_at: string
          dia_utc: string
          id: string
          participante_id: string
          tipo: string
          visitante_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dia_utc?: string
          id?: string
          participante_id: string
          tipo: string
          visitante_key: string
        }
        Update: {
          created_at?: string
          dia_utc?: string
          id?: string
          participante_id?: string
          tipo?: string
          visitante_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_directorio_interacciones_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_directorio_valoraciones: {
        Row: {
          created_at: string
          estado_revision: string
          id: string
          opinion: string
          participante_id: string
          puntuacion: number
          visitante_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estado_revision?: string
          id?: string
          opinion?: string
          participante_id: string
          puntuacion: number
          visitante_key: string
        }
        Update: {
          created_at?: string
          estado_revision?: string
          id?: string
          opinion?: string
          participante_id?: string
          puntuacion?: number
          visitante_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_directorio_valoraciones_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_formacion_pagos: {
        Row: {
          actualizado_en: string
          afiliado_id: string | null
          alumno_user_id: string
          creado_en: string
          curso_id: string
          estado: string
          id: string
          importe: number
          inscripcion_id: string | null
          moneda: string
          pagado_en: string | null
          participante_id: string
          proveedor: string
          referencia_externa: string | null
          referido_id: string | null
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          afiliado_id?: string | null
          alumno_user_id: string
          creado_en?: string
          curso_id: string
          estado?: string
          id?: string
          importe: number
          inscripcion_id?: string | null
          moneda?: string
          pagado_en?: string | null
          participante_id: string
          proveedor: string
          referencia_externa?: string | null
          referido_id?: string | null
        }
        Update: {
          actualizado_en?: string
          afiliado_id?: string | null
          alumno_user_id?: string
          creado_en?: string
          curso_id?: string
          estado?: string
          id?: string
          importe?: number
          inscripcion_id?: string | null
          moneda?: string
          pagado_en?: string | null
          participante_id?: string
          proveedor?: string
          referencia_externa?: string | null
          referido_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aurum_formacion_pagos_afiliado_id_fkey"
            columns: ["afiliado_id"]
            isOneToOne: false
            referencedRelation: "aurum_afiliados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aurum_formacion_pagos_curso_id_fkey"
            columns: ["curso_id"]
            isOneToOne: false
            referencedRelation: "formacion_cursos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aurum_formacion_pagos_inscripcion_id_fkey"
            columns: ["inscripcion_id"]
            isOneToOne: false
            referencedRelation: "formacion_inscripciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aurum_formacion_pagos_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aurum_formacion_pagos_referido_id_fkey"
            columns: ["referido_id"]
            isOneToOne: false
            referencedRelation: "aurum_afiliado_referidos"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_image_migration_items: {
        Row: {
          applied_at: string | null
          array_index: number | null
          array_index_key: number | null
          attempts: number
          created_at: string
          error_message: string | null
          id: string
          job_id: string
          participante_id: string
          resource_field: string
          resource_id: string
          resource_table: string
          resource_type: string
          source_bucket: string
          source_bytes: number | null
          source_mime: string | null
          source_path: string
          source_url: string
          status: string
          target_bytes: number | null
          target_mime: string | null
          target_path: string | null
          target_url: string | null
          updated_at: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          array_index?: number | null
          array_index_key?: never
          attempts?: number
          created_at?: string
          error_message?: string | null
          id?: string
          job_id: string
          participante_id: string
          resource_field: string
          resource_id: string
          resource_table: string
          resource_type: string
          source_bucket?: string
          source_bytes?: number | null
          source_mime?: string | null
          source_path: string
          source_url: string
          status?: string
          target_bytes?: number | null
          target_mime?: string | null
          target_path?: string | null
          target_url?: string | null
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          applied_at?: string | null
          array_index?: number | null
          array_index_key?: never
          attempts?: number
          created_at?: string
          error_message?: string | null
          id?: string
          job_id?: string
          participante_id?: string
          resource_field?: string
          resource_id?: string
          resource_table?: string
          resource_type?: string
          source_bucket?: string
          source_bytes?: number | null
          source_mime?: string | null
          source_path?: string
          source_url?: string
          status?: string
          target_bytes?: number | null
          target_mime?: string | null
          target_path?: string | null
          target_url?: string | null
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aurum_image_migration_items_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "aurum_image_migration_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aurum_image_migration_items_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_image_migration_jobs: {
        Row: {
          batch_size: number
          created_at: string
          created_by: string
          finished_at: string | null
          id: string
          last_error: string | null
          options: NonNullable<Json>
          scan_cursor: string | null
          started_at: string | null
          status: string
          total_converted: number
          total_eligible: number
          total_failed: number
          total_found: number
          total_skipped: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_size?: number
          created_at?: string
          created_by: string
          finished_at?: string | null
          id?: string
          last_error?: string | null
          options?: NonNullable<Json>
          scan_cursor?: string | null
          started_at?: string | null
          status?: string
          total_converted?: number
          total_eligible?: number
          total_failed?: number
          total_found?: number
          total_skipped?: number
          updated_at?: string
        }
        Update: {
          batch_size?: number
          created_at?: string
          created_by?: string
          finished_at?: string | null
          id?: string
          last_error?: string | null
          options?: NonNullable<Json>
          scan_cursor?: string | null
          started_at?: string | null
          status?: string
          total_converted?: number
          total_eligible?: number
          total_failed?: number
          total_found?: number
          total_skipped?: number
          updated_at?: string
        }
        Relationships: []
      }
      aurum_plan_historial_vencimientos: {
        Row: {
          fecha_inicio: string | null
          fecha_vencimiento: string
          id: string
          participante_id: string
          plan_anterior: string
          plan_nuevo: string
          procesado_en: string
        }
        ComputedFields: never
        Insert: {
          fecha_inicio?: string | null
          fecha_vencimiento: string
          id?: string
          participante_id: string
          plan_anterior: string
          plan_nuevo?: string
          procesado_en?: string
        }
        Update: {
          fecha_inicio?: string | null
          fecha_vencimiento?: string
          id?: string
          participante_id?: string
          plan_anterior?: string
          plan_nuevo?: string
          procesado_en?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_plan_historial_vencimientos_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_plan_quotas: {
        Row: {
          almacenamiento_mib: number
          carpetas_mi_nube_max: number
          operaciones_comerciales_mes: number
          plan_id: string
          productos_catalogo_max: number
          updated_at: string
          updated_by: string | null
          usos_render_mes: number
        }
        ComputedFields: never
        Insert: {
          almacenamiento_mib: number
          carpetas_mi_nube_max?: number
          operaciones_comerciales_mes: number
          plan_id: string
          productos_catalogo_max?: number
          updated_at?: string
          updated_by?: string | null
          usos_render_mes: number
        }
        Update: {
          almacenamiento_mib?: number
          carpetas_mi_nube_max?: number
          operaciones_comerciales_mes?: number
          plan_id?: string
          productos_catalogo_max?: number
          updated_at?: string
          updated_by?: string | null
          usos_render_mes?: number
        }
        Relationships: []
      }
      aurum_progreso_config: {
        Row: {
          activado_en: string
          id: boolean
        }
        ComputedFields: never
        Insert: {
          activado_en?: string
          id?: boolean
        }
        Update: {
          activado_en?: string
          id?: boolean
        }
        Relationships: []
      }
      aurum_progreso_eventos: {
        Row: {
          actor_user_id: string | null
          codigo: string
          creado_en: string
          id: string
          metadata: NonNullable<Json>
          participante_id: string
          referencia: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          codigo: string
          creado_en?: string
          id?: string
          metadata?: NonNullable<Json>
          participante_id: string
          referencia: string
          xp: number
        }
        Update: {
          actor_user_id?: string | null
          codigo?: string
          creado_en?: string
          id?: string
          metadata?: NonNullable<Json>
          participante_id?: string
          referencia?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "aurum_progreso_eventos_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_progreso_logros: {
        Row: {
          activo: boolean
          codigo: string
          creado_en: string
          descripcion: string
          nombre: string
          xp_referencia: number
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          codigo: string
          creado_en?: string
          descripcion: string
          nombre: string
          xp_referencia?: number
        }
        Update: {
          activo?: boolean
          codigo?: string
          creado_en?: string
          descripcion?: string
          nombre?: string
          xp_referencia?: number
        }
        Relationships: []
      }
      aurum_progreso_logros_obtenidos: {
        Row: {
          evento_id: string | null
          logro_codigo: string
          obtenido_en: string
          participante_id: string
        }
        ComputedFields: never
        Insert: {
          evento_id?: string | null
          logro_codigo: string
          obtenido_en?: string
          participante_id: string
        }
        Update: {
          evento_id?: string | null
          logro_codigo?: string
          obtenido_en?: string
          participante_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_progreso_logros_obtenidos_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: false
            referencedRelation: "aurum_progreso_eventos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aurum_progreso_logros_obtenidos_logro_codigo_fkey"
            columns: ["logro_codigo"]
            isOneToOne: false
            referencedRelation: "aurum_progreso_logros"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "aurum_progreso_logros_obtenidos_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_progreso_perfiles: {
        Row: {
          actualizado_en: string
          creado_en: string
          mostrar_insignia_publica: boolean
          participante_id: string
          xp_total: number
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          creado_en?: string
          mostrar_insignia_publica?: boolean
          participante_id: string
          xp_total?: number
        }
        Update: {
          actualizado_en?: string
          creado_en?: string
          mostrar_insignia_publica?: boolean
          participante_id?: string
          xp_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "aurum_progreso_perfiles_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: true
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_progreso_retos: {
        Row: {
          activo: boolean
          codigo: string
          creado_en: string
          creado_por: string | null
          descripcion: string
          id: string
          inicia_en: string
          nombre: string
          termina_en: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          codigo: string
          creado_en?: string
          creado_por?: string | null
          descripcion: string
          id?: string
          inicia_en: string
          nombre: string
          termina_en: string
          xp: number
        }
        Update: {
          activo?: boolean
          codigo?: string
          creado_en?: string
          creado_por?: string | null
          descripcion?: string
          id?: string
          inicia_en?: string
          nombre?: string
          termina_en?: string
          xp?: number
        }
        Relationships: []
      }
      aurum_progreso_retos_participantes: {
        Row: {
          creado_en: string
          estado: string
          evento_id: string | null
          evidencia: NonNullable<Json>
          participante_id: string
          reto_id: string
          validado_en: string | null
          validado_por: string | null
        }
        ComputedFields: never
        Insert: {
          creado_en?: string
          estado?: string
          evento_id?: string | null
          evidencia?: NonNullable<Json>
          participante_id: string
          reto_id: string
          validado_en?: string | null
          validado_por?: string | null
        }
        Update: {
          creado_en?: string
          estado?: string
          evento_id?: string | null
          evidencia?: NonNullable<Json>
          participante_id?: string
          reto_id?: string
          validado_en?: string | null
          validado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aurum_progreso_retos_participantes_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: false
            referencedRelation: "aurum_progreso_eventos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aurum_progreso_retos_participantes_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aurum_progreso_retos_participantes_reto_id_fkey"
            columns: ["reto_id"]
            isOneToOne: false
            referencedRelation: "aurum_progreso_retos"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_progreso_validaciones: {
        Row: {
          actor_user_id: string | null
          codigo: string
          creado_en: string
          descripcion: string
          estado: string
          evento_id: string | null
          id: string
          participante_id: string
          revisado_en: string | null
          revisado_por: string | null
          xp: number
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          codigo: string
          creado_en?: string
          descripcion: string
          estado?: string
          evento_id?: string | null
          id?: string
          participante_id: string
          revisado_en?: string | null
          revisado_por?: string | null
          xp: number
        }
        Update: {
          actor_user_id?: string | null
          codigo?: string
          creado_en?: string
          descripcion?: string
          estado?: string
          evento_id?: string | null
          id?: string
          participante_id?: string
          revisado_en?: string | null
          revisado_por?: string | null
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "aurum_progreso_validaciones_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: false
            referencedRelation: "aurum_progreso_eventos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aurum_progreso_validaciones_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_pruebas_comerciales: {
        Row: {
          aprobado_por: string | null
          created_at: string
          estado: string
          id: string
          inicia_en: string | null
          motivo: string | null
          nota_administrador: string | null
          participante_id: string
          plan_solicitado: string
          resuelto_en: string | null
          solicitada_en: string
          solicitada_por: string
          updated_at: string
          vence_en: string | null
        }
        ComputedFields: never
        Insert: {
          aprobado_por?: string | null
          created_at?: string
          estado?: string
          id?: string
          inicia_en?: string | null
          motivo?: string | null
          nota_administrador?: string | null
          participante_id: string
          plan_solicitado: string
          resuelto_en?: string | null
          solicitada_en?: string
          solicitada_por: string
          updated_at?: string
          vence_en?: string | null
        }
        Update: {
          aprobado_por?: string | null
          created_at?: string
          estado?: string
          id?: string
          inicia_en?: string | null
          motivo?: string | null
          nota_administrador?: string | null
          participante_id?: string
          plan_solicitado?: string
          resuelto_en?: string | null
          solicitada_en?: string
          solicitada_por?: string
          updated_at?: string
          vence_en?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aurum_pruebas_comerciales_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_regalos_reclamaciones: {
        Row: {
          campana: string
          comparticion_id: string
          created_at: string
          destinatario_participante_id: string
          id: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          campana: string
          comparticion_id: string
          created_at?: string
          destinatario_participante_id: string
          id?: string
          usuario_id: string
        }
        Update: {
          campana?: string
          comparticion_id?: string
          created_at?: string
          destinatario_participante_id?: string
          id?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_regalos_reclamaciones_comparticion_id_fkey"
            columns: ["comparticion_id"]
            isOneToOne: false
            referencedRelation: "mi_nube_compartidas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aurum_regalos_reclamaciones_destinatario_participante_id_fkey"
            columns: ["destinatario_participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_transfer_usage: {
        Row: {
          consumed_at: string | null
          created_at: string
          expires_at: string | null
          file_count: number
          id: string
          status: string
          total_bytes: number
          transfer_id: string
        }
        ComputedFields: never
        Insert: {
          consumed_at?: string | null
          created_at?: string
          expires_at?: string | null
          file_count?: number
          id?: string
          status?: string
          total_bytes?: number
          transfer_id: string
        }
        Update: {
          consumed_at?: string | null
          created_at?: string
          expires_at?: string | null
          file_count?: number
          id?: string
          status?: string
          total_bytes?: number
          transfer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_transfer_usage_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: true
            referencedRelation: "aurum_transfers"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_transfers: {
        Row: {
          consumed_at: string | null
          created_at: string
          expires_at: string
          file_count: number
          files: NonNullable<Json>
          id: string
          import_claimed_at: string | null
          status: string
          token_hash: string
          total_bytes: number
        }
        ComputedFields: never
        Insert: {
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          file_count?: number
          files?: NonNullable<Json>
          id?: string
          import_claimed_at?: string | null
          status?: string
          token_hash: string
          total_bytes?: number
        }
        Update: {
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          file_count?: number
          files?: NonNullable<Json>
          id?: string
          import_claimed_at?: string | null
          status?: string
          token_hash?: string
          total_bytes?: number
        }
        Relationships: []
      }
      aurum_whatsapp_mensajes: {
        Row: {
          contenido_texto: string | null
          id: string
          message_id: string
          participante_id: string
          phone_number_id: string
          recibido_en: string
          remitente: string
          timestamp_meta: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          contenido_texto?: string | null
          id?: string
          message_id: string
          participante_id: string
          phone_number_id: string
          recibido_en?: string
          remitente: string
          timestamp_meta?: string | null
          tipo?: string
        }
        Update: {
          contenido_texto?: string | null
          id?: string
          message_id?: string
          participante_id?: string
          phone_number_id?: string
          recibido_en?: string
          remitente?: string
          timestamp_meta?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_whatsapp_mensajes_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      aurum_whatsapp_numeros: {
        Row: {
          activo: boolean
          created_at: string
          id: string
          participante_id: string
          phone_number_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          id?: string
          participante_id: string
          phone_number_id: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          created_at?: string
          id?: string
          participante_id?: string
          phone_number_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "aurum_whatsapp_numeros_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: true
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogo_categorias: {
        Row: {
          activo: boolean
          created_at: string
          id: string
          imagen_portada_url: string | null
          nombre: string
          orden: number
          parent_id: string | null
          participante_id: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          id?: string
          imagen_portada_url?: string | null
          nombre: string
          orden?: number
          parent_id?: string | null
          participante_id: string
          slug: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          created_at?: string
          id?: string
          imagen_portada_url?: string | null
          nombre?: string
          orden?: number
          parent_id?: string | null
          participante_id?: string
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalogo_categorias_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "catalogo_categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogo_categorias_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogo_colecciones: {
        Row: {
          created_at: string
          descripcion: string | null
          id: string
          imagen_url: string | null
          nombre: string
          orden: number
          participante_id: string
          publicado: boolean
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descripcion?: string | null
          id?: string
          imagen_url?: string | null
          nombre: string
          orden?: number
          participante_id: string
          publicado?: boolean
          slug?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          descripcion?: string | null
          id?: string
          imagen_url?: string | null
          nombre?: string
          orden?: number
          participante_id?: string
          publicado?: boolean
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalogo_colecciones_participante_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogo_colecciones_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogo_configuracion: {
        Row: {
          auri_bienvenida: string | null
          auri_comercial_activo: boolean
          auri_respuestas_faq: NonNullable<Json>
          campana_barra: NonNullable<Json>
          color_categorias: string
          color_colecciones: string
          color_fondo: string
          color_fondo_productos: string
          color_titulos: string
          created_at: string
          descripcion: string | null
          direccion_contacto: string | null
          email_contacto: string | null
          enlaces_carrusel: NonNullable<Json>
          formacion_descripcion: string | null
          formacion_imagen_url: string | null
          formacion_titulo: string | null
          formacion_visible: boolean
          frase_portada: string | null
          historia_contenido: string | null
          historia_imagen_url: string | null
          historia_titulo: string | null
          id: string
          imagenes_portada: NonNullable<Json>
          intervalo_portada_segundos: number
          logo_url: string | null
          mapa_google_url: string | null
          nieve_navidad: boolean
          nombre_publico: string
          participante_id: string
          permite_cita_presencial: boolean
          permite_cita_virtual: boolean
          plantilla_id: string
          redes_sociales: NonNullable<Json>
          slug: string
          telefono_contacto: string | null
          texto_superior_portada: string | null
          updated_at: string
          visible: boolean
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          auri_bienvenida?: string | null
          auri_comercial_activo?: boolean
          auri_respuestas_faq?: NonNullable<Json>
          campana_barra?: NonNullable<Json>
          color_categorias?: string
          color_colecciones?: string
          color_fondo?: string
          color_fondo_productos?: string
          color_titulos?: string
          created_at?: string
          descripcion?: string | null
          direccion_contacto?: string | null
          email_contacto?: string | null
          enlaces_carrusel?: NonNullable<Json>
          formacion_descripcion?: string | null
          formacion_imagen_url?: string | null
          formacion_titulo?: string | null
          formacion_visible?: boolean
          frase_portada?: string | null
          historia_contenido?: string | null
          historia_imagen_url?: string | null
          historia_titulo?: string | null
          id?: string
          imagenes_portada?: NonNullable<Json>
          intervalo_portada_segundos?: number
          logo_url?: string | null
          mapa_google_url?: string | null
          nieve_navidad?: boolean
          nombre_publico: string
          participante_id: string
          permite_cita_presencial?: boolean
          permite_cita_virtual?: boolean
          plantilla_id?: string
          redes_sociales?: NonNullable<Json>
          slug?: string
          telefono_contacto?: string | null
          texto_superior_portada?: string | null
          updated_at?: string
          visible?: boolean
          whatsapp?: string | null
        }
        Update: {
          auri_bienvenida?: string | null
          auri_comercial_activo?: boolean
          auri_respuestas_faq?: NonNullable<Json>
          campana_barra?: NonNullable<Json>
          color_categorias?: string
          color_colecciones?: string
          color_fondo?: string
          color_fondo_productos?: string
          color_titulos?: string
          created_at?: string
          descripcion?: string | null
          direccion_contacto?: string | null
          email_contacto?: string | null
          enlaces_carrusel?: NonNullable<Json>
          formacion_descripcion?: string | null
          formacion_imagen_url?: string | null
          formacion_titulo?: string | null
          formacion_visible?: boolean
          frase_portada?: string | null
          historia_contenido?: string | null
          historia_imagen_url?: string | null
          historia_titulo?: string | null
          id?: string
          imagenes_portada?: NonNullable<Json>
          intervalo_portada_segundos?: number
          logo_url?: string | null
          mapa_google_url?: string | null
          nieve_navidad?: boolean
          nombre_publico?: string
          participante_id?: string
          permite_cita_presencial?: boolean
          permite_cita_virtual?: boolean
          plantilla_id?: string
          redes_sociales?: NonNullable<Json>
          slug?: string
          telefono_contacto?: string | null
          texto_superior_portada?: string | null
          updated_at?: string
          visible?: boolean
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "catalogo_configuracion_participante_fkey"
            columns: ["participante_id"]
            isOneToOne: true
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogo_configuracion_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: true
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogo_integraciones_dominios: {
        Row: {
          creado_por: string | null
          created_at: string
          dominio: string
          estado: string
          fecha_fin: string | null
          fecha_inicio: string | null
          host_canonico: string | null
          id: string
          metodo_verificacion: string
          modo_uso: string
          participante_id: string
          revocado_at: string | null
          solicitud_id: string | null
          token_verificacion: string
          updated_at: string
          verificado_at: string | null
        }
        ComputedFields: never
        Insert: {
          creado_por?: string | null
          created_at?: string
          dominio: string
          estado?: string
          fecha_fin?: string | null
          fecha_inicio?: string | null
          host_canonico?: string | null
          id?: string
          metodo_verificacion?: string
          modo_uso?: string
          participante_id: string
          revocado_at?: string | null
          solicitud_id?: string | null
          token_verificacion?: string
          updated_at?: string
          verificado_at?: string | null
        }
        Update: {
          creado_por?: string | null
          created_at?: string
          dominio?: string
          estado?: string
          host_canonico?: string | null
          id?: string
          metodo_verificacion?: string
          modo_uso?: string
          participante_id?: string
          revocado_at?: string | null
          solicitud_id?: string | null
          token_verificacion?: string
          updated_at?: string
          verificado_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "catalogo_integraciones_dominios_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogo_integraciones_dominios_solicitud_id_fkey"
            columns: ["solicitud_id"]
            isOneToOne: false
            referencedRelation: "catalogo_solicitudes_integracion"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogo_intenciones_pedido: {
        Row: {
          cantidad_productos: number
          catalogo_slug: string
          created_at: string
          estado: string
          id: string
          items: NonNullable<Json>
          moneda: string | null
          origen: string
          participante_id: string
          total_referencial: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cantidad_productos: number
          catalogo_slug: string
          created_at?: string
          estado?: string
          id?: string
          items: NonNullable<Json>
          moneda?: string | null
          origen?: string
          participante_id: string
          total_referencial?: number | null
          updated_at?: string
        }
        Update: {
          cantidad_productos?: number
          catalogo_slug?: string
          created_at?: string
          estado?: string
          id?: string
          items?: NonNullable<Json>
          moneda?: string | null
          origen?: string
          participante_id?: string
          total_referencial?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalogo_intenciones_pedido_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogo_productos: {
        Row: {
          acabado: string | null
          aurum_render_url: string | null
          categoria: string
          codigo: string
          condicion_envio: string
          created_at: string
          descripcion: string | null
          destacado: boolean
          disponibilidad: string
          ficha_tecnica_url: string | null
          galeria: NonNullable<Json>
          id: string
          imagen_principal_url: string | null
          medidas: string | null
          metal_principal: string | null
          modalidad_talla: string | null
          moneda: string
          mostrar_ficha_tecnica: boolean
          mostrar_precio: boolean
          nombre: string
          notas_internas: string | null
          opciones_compra: NonNullable<Json>
          orden: number
          participante_id: string
          peso_gramos: number | null
          piedras: string | null
          precio_desde: number | null
          publicado: boolean
          sistema_tallas: string | null
          slug: string
          talla: string | null
          tallas_disponibles: string | null
          tecnica: string | null
          tiempo_fabricacion_dias: number | null
          updated_at: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          acabado?: string | null
          aurum_render_url?: string | null
          categoria?: string
          codigo: string
          condicion_envio?: string
          created_at?: string
          descripcion?: string | null
          destacado?: boolean
          disponibilidad?: string
          ficha_tecnica_url?: string | null
          galeria?: NonNullable<Json>
          id?: string
          imagen_principal_url?: string | null
          medidas?: string | null
          metal_principal?: string | null
          modalidad_talla?: string | null
          moneda?: string
          mostrar_ficha_tecnica?: boolean
          mostrar_precio?: boolean
          nombre: string
          notas_internas?: string | null
          opciones_compra?: NonNullable<Json>
          orden?: number
          participante_id: string
          peso_gramos?: number | null
          piedras?: string | null
          precio_desde?: number | null
          publicado?: boolean
          sistema_tallas?: string | null
          slug?: string
          talla?: string | null
          tallas_disponibles?: string | null
          tecnica?: string | null
          tiempo_fabricacion_dias?: number | null
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          acabado?: string | null
          aurum_render_url?: string | null
          categoria?: string
          codigo?: string
          condicion_envio?: string
          created_at?: string
          descripcion?: string | null
          destacado?: boolean
          disponibilidad?: string
          ficha_tecnica_url?: string | null
          galeria?: NonNullable<Json>
          id?: string
          imagen_principal_url?: string | null
          medidas?: string | null
          metal_principal?: string | null
          modalidad_talla?: string | null
          moneda?: string
          mostrar_ficha_tecnica?: boolean
          mostrar_precio?: boolean
          nombre?: string
          notas_internas?: string | null
          opciones_compra?: NonNullable<Json>
          orden?: number
          participante_id?: string
          peso_gramos?: number | null
          piedras?: string | null
          precio_desde?: number | null
          publicado?: boolean
          sistema_tallas?: string | null
          slug?: string
          talla?: string | null
          tallas_disponibles?: string | null
          tecnica?: string | null
          tiempo_fabricacion_dias?: number | null
          updated_at?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "catalogo_productos_participante_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogo_productos_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogo_productos_colecciones: {
        Row: {
          coleccion_id: string
          created_at: string
          producto_id: string
        }
        ComputedFields: never
        Insert: {
          coleccion_id: string
          created_at?: string
          producto_id: string
        }
        Update: {
          coleccion_id?: string
          created_at?: string
          producto_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalogo_productos_colecciones_coleccion_id_fkey"
            columns: ["coleccion_id"]
            isOneToOne: false
            referencedRelation: "catalogo_colecciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogo_productos_colecciones_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "catalogo_productos"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogo_proyectos_nube: {
        Row: {
          archivos: NonNullable<Json>
          carpeta: string
          created_at: string
          participante_id: string
          producto_id: string
          updated_at: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          archivos?: NonNullable<Json>
          carpeta: string
          created_at?: string
          participante_id: string
          producto_id: string
          updated_at?: string
          usuario_id: string
        }
        Update: {
          archivos?: NonNullable<Json>
          carpeta?: string
          created_at?: string
          participante_id?: string
          producto_id?: string
          updated_at?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalogo_proyectos_nube_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: true
            referencedRelation: "catalogo_productos"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogo_solicitudes_cotizacion: {
        Row: {
          cantidad: number
          cliente_id: string | null
          cotizacion_id: string | null
          created_at: string
          email: string | null
          estado: string
          id: string
          mensaje: string | null
          nombre_cliente: string
          participante_id: string
          producto_id: string
          telefono: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cantidad?: number
          cliente_id?: string | null
          cotizacion_id?: string | null
          created_at?: string
          email?: string | null
          estado?: string
          id?: string
          mensaje?: string | null
          nombre_cliente: string
          participante_id: string
          producto_id: string
          telefono?: string | null
          updated_at?: string
        }
        Update: {
          cantidad?: number
          cliente_id?: string | null
          cotizacion_id?: string | null
          created_at?: string
          email?: string | null
          estado?: string
          id?: string
          mensaje?: string | null
          nombre_cliente?: string
          participante_id?: string
          producto_id?: string
          telefono?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalogo_solicitudes_cotizacion_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogo_solicitudes_cotizacion_cotizacion_id_fkey"
            columns: ["cotizacion_id"]
            isOneToOne: false
            referencedRelation: "cotizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogo_solicitudes_cotizacion_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogo_solicitudes_cotizacion_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "catalogo_productos"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogo_solicitudes_integracion: {
        Row: {
          created_at: string
          dominio: string
          estado: string
          id: string
          notas_internas: string | null
          pago_estado: string
          participante_id: string
          plataforma: string | null
          revisado_por: string | null
          solicitado_por: string | null
          updated_at: string
          url_destino: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dominio: string
          estado?: string
          id?: string
          notas_internas?: string | null
          pago_estado?: string
          participante_id: string
          plataforma?: string | null
          revisado_por?: string | null
          solicitado_por?: string | null
          updated_at?: string
          url_destino?: string | null
        }
        Update: {
          created_at?: string
          dominio?: string
          estado?: string
          id?: string
          notas_internas?: string | null
          pago_estado?: string
          participante_id?: string
          plataforma?: string | null
          revisado_por?: string | null
          solicitado_por?: string | null
          updated_at?: string
          url_destino?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "catalogo_solicitudes_integracion_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      clientes: {
        Row: {
          ciudad: string | null
          creado_por: string | null
          created_at: string
          direccion: string | null
          documento: string | null
          email: string | null
          estado: string
          fecha_nacimiento: string | null
          id: string
          metadata: NonNullable<Json>
          nombre: string
          notas: string
          participante_id: string | null
          sede_id: string | null
          telefono: string | null
          tipo: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          ciudad?: string | null
          creado_por?: string | null
          created_at?: string
          direccion?: string | null
          documento?: string | null
          email?: string | null
          estado?: string
          fecha_nacimiento?: string | null
          id?: string
          metadata?: NonNullable<Json>
          nombre: string
          notas?: string
          participante_id?: string | null
          sede_id?: string | null
          telefono?: string | null
          tipo?: string
          whatsapp?: string | null
        }
        Update: {
          ciudad?: string | null
          creado_por?: string | null
          created_at?: string
          direccion?: string | null
          documento?: string | null
          email?: string | null
          estado?: string
          fecha_nacimiento?: string | null
          id?: string
          metadata?: NonNullable<Json>
          nombre?: string
          notas?: string
          participante_id?: string | null
          sede_id?: string | null
          telefono?: string | null
          tipo?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clientes_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clientes_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      compra_detalles: {
        Row: {
          cantidad: number
          cantidad_recibida: number
          compra_id: string
          costo_unitario: number
          created_at: string
          descripcion: string
          id: string
          impuesto: number
          material_id: string
          unidad: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cantidad: number
          cantidad_recibida?: number
          compra_id: string
          costo_unitario: number
          created_at?: string
          descripcion?: string
          id?: string
          impuesto?: number
          material_id: string
          unidad?: string
          updated_at?: string
        }
        Update: {
          cantidad?: number
          cantidad_recibida?: number
          compra_id?: string
          costo_unitario?: number
          created_at?: string
          descripcion?: string
          id?: string
          impuesto?: number
          material_id?: string
          unidad?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compra_detalles_compra_id_fkey"
            columns: ["compra_id"]
            isOneToOne: false
            referencedRelation: "compras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compra_detalles_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "inventario"
            referencedColumns: ["id"]
          },
        ]
      }
      compras: {
        Row: {
          creado_por: string | null
          created_at: string
          estado: string
          fecha_emision: string
          fecha_entrega: string | null
          id: string
          impuestos: number
          moneda: string
          notas: string
          numero: string
          proveedor_nombre: string
          proveedor_participante_id: string | null
          sede_id: string
          subtotal: number
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          creado_por?: string | null
          created_at?: string
          estado?: string
          fecha_emision?: string
          fecha_entrega?: string | null
          id?: string
          impuestos?: number
          moneda?: string
          notas?: string
          numero: string
          proveedor_nombre?: string
          proveedor_participante_id?: string | null
          sede_id: string
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Update: {
          creado_por?: string | null
          created_at?: string
          estado?: string
          fecha_emision?: string
          fecha_entrega?: string | null
          id?: string
          impuestos?: number
          moneda?: string
          notas?: string
          numero?: string
          proveedor_nombre?: string
          proveedor_participante_id?: string | null
          sede_id?: string
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compras_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      compras_archivos_digitales: {
        Row: {
          archivo_id: string
          comprador_usuario_id: string
          created_at: string
          estado_pago: string
          id: string
          moneda: string
          pagado_en: string | null
          precio_pagado: number
          proveedor_pago: string | null
          referencia_pago: string | null
          updated_at: string
          vendedor_usuario_id: string
        }
        ComputedFields: never
        Insert: {
          archivo_id: string
          comprador_usuario_id: string
          created_at?: string
          estado_pago?: string
          id?: string
          moneda: string
          pagado_en?: string | null
          precio_pagado: number
          proveedor_pago?: string | null
          referencia_pago?: string | null
          updated_at?: string
          vendedor_usuario_id: string
        }
        Update: {
          archivo_id?: string
          comprador_usuario_id?: string
          created_at?: string
          estado_pago?: string
          id?: string
          moneda?: string
          pagado_en?: string | null
          precio_pagado?: number
          proveedor_pago?: string | null
          referencia_pago?: string | null
          updated_at?: string
          vendedor_usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "compras_archivos_digitales_archivo_id_fkey"
            columns: ["archivo_id"]
            isOneToOne: false
            referencedRelation: "archivos_digitales_marketplace"
            referencedColumns: ["id"]
          },
        ]
      }
      config_areas: {
        Row: {
          alerta_activa: boolean
          area: string
          created_at: string
          horas_objetivo: number
          id: string
          sede_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alerta_activa?: boolean
          area: string
          created_at?: string
          horas_objetivo?: number
          id?: string
          sede_id?: string | null
          updated_at?: string
        }
        Update: {
          alerta_activa?: boolean
          area?: string
          created_at?: string
          horas_objetivo?: number
          id?: string
          sede_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "config_areas_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      config_sistema: {
        Row: {
          clave: string
          created_at: string
          updated_at: string
          valor: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          clave: string
          created_at?: string
          updated_at?: string
          valor?: NonNullable<Json>
        }
        Update: {
          clave?: string
          created_at?: string
          updated_at?: string
          valor?: NonNullable<Json>
        }
        Relationships: []
      }
      consultas_comerciales: {
        Row: {
          created_at: string
          email: string
          estado: string
          id: string
          interes: string
          mensaje: string
          nombre: string
          telefono: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          estado?: string
          id?: string
          interes: string
          mensaje: string
          nombre: string
          telefono?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          estado?: string
          id?: string
          interes?: string
          mensaje?: string
          nombre?: string
          telefono?: string | null
        }
        Relationships: []
      }
      contrato_numeradores: {
        Row: {
          anio: number
          sede_id: string
          ultimo_numero: number
        }
        ComputedFields: never
        Insert: {
          anio: number
          sede_id: string
          ultimo_numero?: number
        }
        Update: {
          anio?: number
          sede_id?: string
          ultimo_numero?: number
        }
        Relationships: [
          {
            foreignKeyName: "contrato_numeradores_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      contrato_pagos: {
        Row: {
          concepto: string
          contrato_id: string | null
          contrato_numero: string
          created_at: string
          fecha: string
          id: string
          monto: number
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          concepto?: string
          contrato_id?: string | null
          contrato_numero?: string
          created_at?: string
          fecha?: string
          id?: string
          monto?: number
          usuario_id?: string | null
        }
        Update: {
          concepto?: string
          contrato_id?: string | null
          contrato_numero?: string
          created_at?: string
          fecha?: string
          id?: string
          monto?: number
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contrato_pagos_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contrato_pagos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      contratos: {
        Row: {
          abonado: number
          cliente: string
          cotizacion_id: string | null
          created_at: string
          id: string
          notas: string
          numero: string
          origen: string
          pdf_generado_at: string | null
          pdf_sha256: string | null
          pdf_storage_path: string | null
          sede_id: string | null
          telefono: string
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          abonado?: number
          cliente?: string
          cotizacion_id?: string | null
          created_at?: string
          id?: string
          notas?: string
          numero: string
          origen?: string
          pdf_generado_at?: string | null
          pdf_sha256?: string | null
          pdf_storage_path?: string | null
          sede_id?: string | null
          telefono?: string
          total?: number
          updated_at?: string
        }
        Update: {
          abonado?: number
          cliente?: string
          cotizacion_id?: string | null
          created_at?: string
          id?: string
          notas?: string
          numero?: string
          origen?: string
          pdf_generado_at?: string | null
          pdf_sha256?: string | null
          pdf_storage_path?: string | null
          sede_id?: string | null
          telefono?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contratos_cotizacion_id_fkey"
            columns: ["cotizacion_id"]
            isOneToOne: false
            referencedRelation: "cotizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      control_calidad: {
        Row: {
          created_at: string
          descripcion: string
          evidencia_url: string | null
          id: string
          inspeccionado_por: string
          motivo: string
          orden_produccion_id: string
          resultado: string
          retrabajo_trabajo_id: string | null
          tipo: string
          trabajo_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descripcion?: string
          evidencia_url?: string | null
          id?: string
          inspeccionado_por: string
          motivo?: string
          orden_produccion_id: string
          resultado?: string
          retrabajo_trabajo_id?: string | null
          tipo?: string
          trabajo_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          descripcion?: string
          evidencia_url?: string | null
          id?: string
          inspeccionado_por?: string
          motivo?: string
          orden_produccion_id?: string
          resultado?: string
          retrabajo_trabajo_id?: string | null
          tipo?: string
          trabajo_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "control_calidad_orden_produccion_id_fkey"
            columns: ["orden_produccion_id"]
            isOneToOne: false
            referencedRelation: "ordenes_produccion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "control_calidad_retrabajo_trabajo_id_fkey"
            columns: ["retrabajo_trabajo_id"]
            isOneToOne: false
            referencedRelation: "trabajos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "control_calidad_trabajo_id_fkey"
            columns: ["trabajo_id"]
            isOneToOne: false
            referencedRelation: "trabajos"
            referencedColumns: ["id"]
          },
        ]
      }
      cotizacion_detalles: {
        Row: {
          cantidad: number
          costo_unitario: number
          cotizacion_id: string
          created_at: string
          descripcion: string
          id: string
          metadata: NonNullable<Json>
          orden: number
          precio_unitario: number
          tipo: string
          total_costo: number
          total_precio: number
          unidad: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cantidad?: number
          costo_unitario?: number
          cotizacion_id: string
          created_at?: string
          descripcion?: string
          id?: string
          metadata?: NonNullable<Json>
          orden?: number
          precio_unitario?: number
          tipo?: string
          total_costo?: number
          total_precio?: number
          unidad?: string
          updated_at?: string
        }
        Update: {
          cantidad?: number
          costo_unitario?: number
          cotizacion_id?: string
          created_at?: string
          descripcion?: string
          id?: string
          metadata?: NonNullable<Json>
          orden?: number
          precio_unitario?: number
          tipo?: string
          total_costo?: number
          total_precio?: number
          unidad?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cotizacion_detalles_cotizacion_id_fkey"
            columns: ["cotizacion_id"]
            isOneToOne: false
            referencedRelation: "cotizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      cotizacion_documentos_publicos: {
        Row: {
          cotizacion_id: string
          creado_por: string | null
          created_at: string
          id: string
          public_url: string
          storage_path: string
          version: number
        }
        ComputedFields: never
        Insert: {
          cotizacion_id: string
          creado_por?: string | null
          created_at?: string
          id?: string
          public_url: string
          storage_path: string
          version: number
        }
        Update: {
          cotizacion_id?: string
          creado_por?: string | null
          created_at?: string
          id?: string
          public_url?: string
          storage_path?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "cotizacion_documentos_publicos_cotizacion_id_fkey"
            columns: ["cotizacion_id"]
            isOneToOne: false
            referencedRelation: "cotizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      cotizacion_numeradores: {
        Row: {
          anio: number
          sede_id: string
          ultimo_numero: number
        }
        ComputedFields: never
        Insert: {
          anio: number
          sede_id: string
          ultimo_numero?: number
        }
        Update: {
          anio?: number
          sede_id?: string
          ultimo_numero?: number
        }
        Relationships: [
          {
            foreignKeyName: "cotizacion_numeradores_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      cotizacion_respuestas_cliente: {
        Row: {
          accion: string
          comentario: string
          cotizacion_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          accion: string
          comentario?: string
          cotizacion_id: string
          created_at?: string
          id?: string
        }
        Update: {
          accion?: string
          comentario?: string
          cotizacion_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cotizacion_respuestas_cliente_cotizacion_id_fkey"
            columns: ["cotizacion_id"]
            isOneToOne: false
            referencedRelation: "cotizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      cotizaciones: {
        Row: {
          anticipo: number
          cliente_id: string | null
          creado_por: string | null
          created_at: string
          descuento: number
          estado: string
          fecha_emision: string
          fecha_entrega_solicitada: string | null
          fecha_vencimiento: string | null
          id: string
          identidad_comercial: NonNullable<Json>
          identidad_comercial_id: string | null
          impuestos: number
          moneda: string
          notas_cliente: string
          notas_internas: string
          numero: string
          participante_id: string | null
          proyecto_joya_id: string | null
          reemplaza_id: string | null
          sede_id: string | null
          seguimiento_codigo: string
          seguimiento_token: string
          subtotal: number
          subtotal_costo: number
          total: number
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          anticipo?: number
          cliente_id?: string | null
          creado_por?: string | null
          created_at?: string
          descuento?: number
          estado?: string
          fecha_emision?: string
          fecha_entrega_solicitada?: string | null
          fecha_vencimiento?: string | null
          id?: string
          identidad_comercial?: NonNullable<Json>
          identidad_comercial_id?: string | null
          impuestos?: number
          moneda?: string
          notas_cliente?: string
          notas_internas?: string
          numero?: string
          participante_id?: string | null
          proyecto_joya_id?: string | null
          reemplaza_id?: string | null
          sede_id?: string | null
          seguimiento_codigo?: string
          seguimiento_token?: string
          subtotal?: number
          subtotal_costo?: number
          total?: number
          updated_at?: string
          version?: number
        }
        Update: {
          anticipo?: number
          cliente_id?: string | null
          creado_por?: string | null
          created_at?: string
          descuento?: number
          estado?: string
          fecha_emision?: string
          fecha_entrega_solicitada?: string | null
          fecha_vencimiento?: string | null
          id?: string
          identidad_comercial?: NonNullable<Json>
          identidad_comercial_id?: string | null
          impuestos?: number
          moneda?: string
          notas_cliente?: string
          notas_internas?: string
          numero?: string
          participante_id?: string | null
          proyecto_joya_id?: string | null
          reemplaza_id?: string | null
          sede_id?: string | null
          seguimiento_codigo?: string
          seguimiento_token?: string
          subtotal?: number
          subtotal_costo?: number
          total?: number
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "cotizaciones_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotizaciones_identidad_comercial_id_fkey"
            columns: ["identidad_comercial_id"]
            isOneToOne: false
            referencedRelation: "identidades_comerciales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotizaciones_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotizaciones_proyecto_joya_id_fkey"
            columns: ["proyecto_joya_id"]
            isOneToOne: false
            referencedRelation: "proyectos_joya"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotizaciones_reemplaza_id_fkey"
            columns: ["reemplaza_id"]
            isOneToOne: false
            referencedRelation: "cotizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotizaciones_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      directorio_ranking_config: {
        Row: {
          actividad_dias: number
          actualizado_en: string
          diamantes_por_categoria: number
          gracia_degradacion_dias: number
          id: boolean
          nivel_bronce: number
          nivel_oro: number
          nivel_plata: number
          peso_actividad: number
          peso_perfil: number
          peso_productos: number
          peso_verificacion: number
        }
        ComputedFields: never
        Insert: {
          actividad_dias?: number
          actualizado_en?: string
          diamantes_por_categoria?: number
          gracia_degradacion_dias?: number
          id?: boolean
          nivel_bronce?: number
          nivel_oro?: number
          nivel_plata?: number
          peso_actividad?: number
          peso_perfil?: number
          peso_productos?: number
          peso_verificacion?: number
        }
        Update: {
          actividad_dias?: number
          actualizado_en?: string
          diamantes_por_categoria?: number
          gracia_degradacion_dias?: number
          id?: boolean
          nivel_bronce?: number
          nivel_oro?: number
          nivel_plata?: number
          peso_actividad?: number
          peso_perfil?: number
          peso_productos?: number
          peso_verificacion?: number
        }
        Relationships: []
      }
      directorio_ranking_historial: {
        Row: {
          calculado_en: string
          id: string
          nivel: string
          participante_id: string
          periodo_actividad_dias: number
          posicion_diamante: number | null
          puntuacion_actividad: number
          puntuacion_perfil: number
          puntuacion_productos: number
          puntuacion_total: number
          puntuacion_verificacion: number
        }
        ComputedFields: never
        Insert: {
          calculado_en?: string
          id?: string
          nivel?: string
          participante_id: string
          periodo_actividad_dias?: number
          posicion_diamante?: number | null
          puntuacion_actividad?: number
          puntuacion_perfil?: number
          puntuacion_productos?: number
          puntuacion_total?: number
          puntuacion_verificacion?: number
        }
        Update: {
          calculado_en?: string
          id?: string
          nivel?: string
          participante_id?: string
          periodo_actividad_dias?: number
          posicion_diamante?: number | null
          puntuacion_actividad?: number
          puntuacion_perfil?: number
          puntuacion_productos?: number
          puntuacion_total?: number
          puntuacion_verificacion?: number
        }
        Relationships: [
          {
            foreignKeyName: "directorio_ranking_historial_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      directorio_ranking_verificaciones: {
        Row: {
          actualizado_en: string
          creado_en: string
          estado: string
          id: string
          observaciones: string | null
          participante_id: string
          tipo_verificacion: string | null
          verificado: boolean
          verificado_en: string | null
          verificado_por: string | null
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          creado_en?: string
          estado?: string
          id?: string
          observaciones?: string | null
          participante_id: string
          tipo_verificacion?: string | null
          verificado?: boolean
          verificado_en?: string | null
          verificado_por?: string | null
        }
        Update: {
          actualizado_en?: string
          creado_en?: string
          estado?: string
          id?: string
          observaciones?: string | null
          participante_id?: string
          tipo_verificacion?: string | null
          verificado?: boolean
          verificado_en?: string | null
          verificado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "directorio_ranking_verificaciones_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: true
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      ecosistema_participantes: {
        Row: {
          ciudad: string | null
          comunidad_visible: boolean
          created_at: string
          descripcion: string | null
          email: string | null
          estado: string
          id: string
          metadata: NonNullable<Json>
          nombre: string
          notas_owner: string | null
          razon_social: string | null
          sede_id: string | null
          telefono: string | null
          tipo_participante: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ciudad?: string | null
          comunidad_visible?: boolean
          created_at?: string
          descripcion?: string | null
          email?: string | null
          estado?: string
          id?: string
          metadata?: NonNullable<Json>
          nombre: string
          notas_owner?: string | null
          razon_social?: string | null
          sede_id?: string | null
          telefono?: string | null
          tipo_participante?: string
          updated_at?: string
        }
        Update: {
          ciudad?: string | null
          comunidad_visible?: boolean
          created_at?: string
          descripcion?: string | null
          email?: string | null
          estado?: string
          id?: string
          metadata?: NonNullable<Json>
          nombre?: string
          notas_owner?: string | null
          razon_social?: string | null
          sede_id?: string | null
          telefono?: string | null
          tipo_participante?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ecosistema_participantes_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      especialidades: {
        Row: {
          activa: boolean
          categoria: string | null
          created_at: string
          id: string
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          categoria?: string | null
          created_at?: string
          id?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          activa?: boolean
          categoria?: string | null
          created_at?: string
          id?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      formacion_contenidos_lectura: {
        Row: {
          publicado: boolean
          secciones: NonNullable<Json>
          sesion_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          publicado?: boolean
          secciones?: NonNullable<Json>
          sesion_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          publicado?: boolean
          secciones?: NonNullable<Json>
          sesion_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "formacion_contenidos_lectura_sesion_id_fkey"
            columns: ["sesion_id"]
            isOneToOne: true
            referencedRelation: "formacion_sesiones"
            referencedColumns: ["id"]
          },
        ]
      }
      formacion_cursos: {
        Row: {
          creado_por: string | null
          created_at: string
          descripcion: string | null
          duracion_horas: number
          estado: string
          id: string
          modalidad: string
          participante_id: string
          slug: string
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          creado_por?: string | null
          created_at?: string
          descripcion?: string | null
          duracion_horas?: number
          estado?: string
          id?: string
          modalidad?: string
          participante_id: string
          slug: string
          titulo: string
          updated_at?: string
        }
        Update: {
          creado_por?: string | null
          created_at?: string
          descripcion?: string | null
          duracion_horas?: number
          estado?: string
          id?: string
          modalidad?: string
          participante_id?: string
          slug?: string
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "formacion_cursos_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      formacion_examenes: {
        Row: {
          aleatorizar_preguntas: boolean
          creado_por: string | null
          created_at: string
          curso_id: string
          disponible_desde: string | null
          disponible_hasta: string | null
          duracion_minutos: number | null
          id: string
          instrucciones: string | null
          intentos_permitidos: number
          participante_id: string
          permitir_retroceso: boolean
          publicado: boolean
          puntaje_maximo: number
          sesion_id: string | null
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aleatorizar_preguntas?: boolean
          creado_por?: string | null
          created_at?: string
          curso_id: string
          disponible_desde?: string | null
          disponible_hasta?: string | null
          duracion_minutos?: number | null
          id?: string
          instrucciones?: string | null
          intentos_permitidos?: number
          participante_id: string
          permitir_retroceso?: boolean
          publicado?: boolean
          puntaje_maximo?: number
          sesion_id?: string | null
          titulo: string
          updated_at?: string
        }
        Update: {
          aleatorizar_preguntas?: boolean
          creado_por?: string | null
          created_at?: string
          curso_id?: string
          disponible_desde?: string | null
          disponible_hasta?: string | null
          duracion_minutos?: number | null
          id?: string
          instrucciones?: string | null
          intentos_permitidos?: number
          participante_id?: string
          permitir_retroceso?: boolean
          publicado?: boolean
          puntaje_maximo?: number
          sesion_id?: string | null
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "formacion_examenes_curso_fk"
            columns: ["curso_id", "participante_id"]
            isOneToOne: false
            referencedRelation: "formacion_cursos"
            referencedColumns: ["id", "participante_id"]
          },
          {
            foreignKeyName: "formacion_examenes_sesion_fk"
            columns: ["sesion_id", "participante_id"]
            isOneToOne: false
            referencedRelation: "formacion_sesiones"
            referencedColumns: ["id", "participante_id"]
          },
        ]
      }
      formacion_inscripciones: {
        Row: {
          alumno_user_id: string | null
          created_at: string
          curso_id: string
          email_alumno: string
          estado: string
          fecha_inscripcion: string
          id: string
          nombre_alumno: string | null
          participante_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alumno_user_id?: string | null
          created_at?: string
          curso_id: string
          email_alumno: string
          estado?: string
          fecha_inscripcion?: string
          id?: string
          nombre_alumno?: string | null
          participante_id: string
          updated_at?: string
        }
        Update: {
          alumno_user_id?: string | null
          created_at?: string
          curso_id?: string
          email_alumno?: string
          estado?: string
          fecha_inscripcion?: string
          id?: string
          nombre_alumno?: string | null
          participante_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "formacion_inscripciones_curso_fk"
            columns: ["curso_id", "participante_id"]
            isOneToOne: false
            referencedRelation: "formacion_cursos"
            referencedColumns: ["id", "participante_id"]
          },
        ]
      }
      formacion_intentos: {
        Row: {
          alumno_user_id: string
          calificacion: number | null
          calificado_en: string | null
          calificado_por: string | null
          curso_id: string
          enviado_en: string
          estado: string
          examen_id: string
          id: string
          iniciado_en: string
          numero_intento: number
          observaciones_docente: string | null
          orden_preguntas: string[] | null
          participante_id: string
          pregunta_actual: number
          puntaje_maximo: number
          puntaje_obtenido: number
          respuestas: NonNullable<Json>
          vence_en: string | null
        }
        ComputedFields: never
        Insert: {
          alumno_user_id: string
          calificacion?: number | null
          calificado_en?: string | null
          calificado_por?: string | null
          curso_id: string
          enviado_en?: string
          estado?: string
          examen_id: string
          id?: string
          iniciado_en?: string
          numero_intento: number
          observaciones_docente?: string | null
          orden_preguntas?: string[] | null
          participante_id: string
          pregunta_actual?: number
          puntaje_maximo: number
          puntaje_obtenido?: number
          respuestas?: NonNullable<Json>
          vence_en?: string | null
        }
        Update: {
          alumno_user_id?: string
          calificacion?: number | null
          calificado_en?: string | null
          calificado_por?: string | null
          curso_id?: string
          enviado_en?: string
          estado?: string
          examen_id?: string
          id?: string
          iniciado_en?: string
          numero_intento?: number
          observaciones_docente?: string | null
          orden_preguntas?: string[] | null
          participante_id?: string
          pregunta_actual?: number
          puntaje_maximo?: number
          puntaje_obtenido?: number
          respuestas?: NonNullable<Json>
          vence_en?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "formacion_intentos_curso_fk"
            columns: ["curso_id", "participante_id"]
            isOneToOne: false
            referencedRelation: "formacion_cursos"
            referencedColumns: ["id", "participante_id"]
          },
          {
            foreignKeyName: "formacion_intentos_examen_fk"
            columns: ["examen_id", "participante_id"]
            isOneToOne: false
            referencedRelation: "formacion_examenes"
            referencedColumns: ["id", "participante_id"]
          },
        ]
      }
      formacion_materiales: {
        Row: {
          created_at: string
          curso_id: string
          descripcion: string | null
          id: string
          mime_type: string
          nombre_archivo: string
          orden: number
          participante_id: string
          publicado: boolean
          ruta_storage: string
          sesion_id: string | null
          subido_por: string | null
          tamano_bytes: number
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          curso_id: string
          descripcion?: string | null
          id?: string
          mime_type: string
          nombre_archivo: string
          orden?: number
          participante_id: string
          publicado?: boolean
          ruta_storage: string
          sesion_id?: string | null
          subido_por?: string | null
          tamano_bytes: number
          titulo: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          curso_id?: string
          descripcion?: string | null
          id?: string
          mime_type?: string
          nombre_archivo?: string
          orden?: number
          participante_id?: string
          publicado?: boolean
          ruta_storage?: string
          sesion_id?: string | null
          subido_por?: string | null
          tamano_bytes?: number
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "formacion_materiales_curso_fk"
            columns: ["curso_id", "participante_id"]
            isOneToOne: false
            referencedRelation: "formacion_cursos"
            referencedColumns: ["id", "participante_id"]
          },
          {
            foreignKeyName: "formacion_materiales_sesion_fk"
            columns: ["sesion_id", "participante_id"]
            isOneToOne: false
            referencedRelation: "formacion_sesiones"
            referencedColumns: ["id", "participante_id"]
          },
        ]
      }
      formacion_notas: {
        Row: {
          actualizado_por: string | null
          created_at: string
          curso_id: string
          estado: string
          id: string
          inscripcion_id: string
          nota_final: number | null
          observaciones: string | null
          participante_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actualizado_por?: string | null
          created_at?: string
          curso_id: string
          estado?: string
          id?: string
          inscripcion_id: string
          nota_final?: number | null
          observaciones?: string | null
          participante_id: string
          updated_at?: string
        }
        Update: {
          actualizado_por?: string | null
          created_at?: string
          curso_id?: string
          estado?: string
          id?: string
          inscripcion_id?: string
          nota_final?: number | null
          observaciones?: string | null
          participante_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "formacion_notas_curso_fk"
            columns: ["curso_id", "participante_id"]
            isOneToOne: false
            referencedRelation: "formacion_cursos"
            referencedColumns: ["id", "participante_id"]
          },
          {
            foreignKeyName: "formacion_notas_inscripcion_fk"
            columns: ["inscripcion_id", "participante_id"]
            isOneToOne: false
            referencedRelation: "formacion_inscripciones"
            referencedColumns: ["id", "participante_id"]
          },
          {
            foreignKeyName: "formacion_notas_inscripcion_id_fkey"
            columns: ["inscripcion_id"]
            isOneToOne: true
            referencedRelation: "formacion_inscripciones"
            referencedColumns: ["id"]
          },
        ]
      }
      formacion_preguntas: {
        Row: {
          created_at: string
          enunciado: string
          examen_id: string
          id: string
          obligatoria: boolean
          opciones: NonNullable<Json>
          orden: number
          participante_id: string
          puntaje: number
          respuesta_correcta: Json | null
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enunciado: string
          examen_id: string
          id?: string
          obligatoria?: boolean
          opciones?: NonNullable<Json>
          orden?: number
          participante_id: string
          puntaje?: number
          respuesta_correcta?: Json | null
          tipo: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          enunciado?: string
          examen_id?: string
          id?: string
          obligatoria?: boolean
          opciones?: NonNullable<Json>
          orden?: number
          participante_id?: string
          puntaje?: number
          respuesta_correcta?: Json | null
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "formacion_preguntas_examen_fk"
            columns: ["examen_id", "participante_id"]
            isOneToOne: false
            referencedRelation: "formacion_examenes"
            referencedColumns: ["id", "participante_id"]
          },
        ]
      }
      formacion_progreso_lecturas: {
        Row: {
          alumno_user_id: string
          completada_en: string
          sesion_id: string
        }
        ComputedFields: never
        Insert: {
          alumno_user_id: string
          completada_en?: string
          sesion_id: string
        }
        Update: {
          alumno_user_id?: string
          completada_en?: string
          sesion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "formacion_progreso_lecturas_sesion_id_fkey"
            columns: ["sesion_id"]
            isOneToOne: false
            referencedRelation: "formacion_sesiones"
            referencedColumns: ["id"]
          },
        ]
      }
      formacion_sesiones: {
        Row: {
          bloqueada: boolean
          created_at: string
          curso_id: string
          descripcion: string | null
          duracion_horas: number
          fecha_programada: string | null
          id: string
          numero: number
          orden: number
          participante_id: string
          publicada: boolean
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bloqueada?: boolean
          created_at?: string
          curso_id: string
          descripcion?: string | null
          duracion_horas?: number
          fecha_programada?: string | null
          id?: string
          numero: number
          orden?: number
          participante_id: string
          publicada?: boolean
          titulo: string
          updated_at?: string
        }
        Update: {
          bloqueada?: boolean
          created_at?: string
          curso_id?: string
          descripcion?: string | null
          duracion_horas?: number
          fecha_programada?: string | null
          id?: string
          numero?: number
          orden?: number
          participante_id?: string
          publicada?: boolean
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "formacion_sesiones_curso_fk"
            columns: ["curso_id", "participante_id"]
            isOneToOne: false
            referencedRelation: "formacion_cursos"
            referencedColumns: ["id", "participante_id"]
          },
        ]
      }
      gastos: {
        Row: {
          categoria: string
          concepto: string
          created_at: string
          fecha: string
          id: string
          importe: number
          sede_id: string | null
          updated_at: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          categoria?: string
          concepto?: string
          created_at?: string
          fecha?: string
          id?: string
          importe?: number
          sede_id?: string | null
          updated_at?: string
          usuario_id?: string | null
        }
        Update: {
          categoria?: string
          concepto?: string
          created_at?: string
          fecha?: string
          id?: string
          importe?: number
          sede_id?: string | null
          updated_at?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gastos_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      identidades_comerciales: {
        Row: {
          activa: boolean
          ciudad: string | null
          color_principal: string | null
          created_at: string
          direccion: string | null
          email: string | null
          id: string
          identificador_fiscal_label: string | null
          impuesto_activo: boolean | null
          impuesto_incluido: boolean | null
          impuesto_nombre: string | null
          impuesto_tasa: number | null
          logo_url: string | null
          metadata: NonNullable<Json>
          moneda_codigo: string | null
          moneda_simbolo: string | null
          nombre_comercial: string
          pais_codigo: string | null
          pais_nombre: string | null
          participante_id: string | null
          pie_documento: string | null
          razon_social: string | null
          rnp_bienes: string | null
          rpp_servicios: string | null
          ruc: string | null
          sede_id: string | null
          sitio_web: string | null
          telefono: string | null
          updated_at: string
          whatsapp: string | null
          zona_horaria: string | null
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          ciudad?: string | null
          color_principal?: string | null
          created_at?: string
          direccion?: string | null
          email?: string | null
          id?: string
          identificador_fiscal_label?: string | null
          impuesto_activo?: boolean | null
          impuesto_incluido?: boolean | null
          impuesto_nombre?: string | null
          impuesto_tasa?: number | null
          logo_url?: string | null
          metadata?: NonNullable<Json>
          moneda_codigo?: string | null
          moneda_simbolo?: string | null
          nombre_comercial: string
          pais_codigo?: string | null
          pais_nombre?: string | null
          participante_id?: string | null
          pie_documento?: string | null
          razon_social?: string | null
          rnp_bienes?: string | null
          rpp_servicios?: string | null
          ruc?: string | null
          sede_id?: string | null
          sitio_web?: string | null
          telefono?: string | null
          updated_at?: string
          whatsapp?: string | null
          zona_horaria?: string | null
        }
        Update: {
          activa?: boolean
          ciudad?: string | null
          color_principal?: string | null
          created_at?: string
          direccion?: string | null
          email?: string | null
          id?: string
          identificador_fiscal_label?: string | null
          impuesto_activo?: boolean | null
          impuesto_incluido?: boolean | null
          impuesto_nombre?: string | null
          impuesto_tasa?: number | null
          logo_url?: string | null
          metadata?: NonNullable<Json>
          moneda_codigo?: string | null
          moneda_simbolo?: string | null
          nombre_comercial?: string
          pais_codigo?: string | null
          pais_nombre?: string | null
          participante_id?: string | null
          pie_documento?: string | null
          razon_social?: string | null
          rnp_bienes?: string | null
          rpp_servicios?: string | null
          ruc?: string | null
          sede_id?: string | null
          sitio_web?: string | null
          telefono?: string | null
          updated_at?: string
          whatsapp?: string | null
          zona_horaria?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "identidades_comerciales_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "identidades_comerciales_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      incidencias_trabajo: {
        Row: {
          created_at: string
          descripcion: string
          estado: string
          id: string
          reportado_por: string | null
          resolucion: string | null
          resuelto_at: string | null
          resuelto_por: string | null
          tipo: string
          trabajo_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descripcion?: string
          estado?: string
          id?: string
          reportado_por?: string | null
          resolucion?: string | null
          resuelto_at?: string | null
          resuelto_por?: string | null
          tipo?: string
          trabajo_id: string
        }
        Update: {
          created_at?: string
          descripcion?: string
          estado?: string
          id?: string
          reportado_por?: string | null
          resolucion?: string | null
          resuelto_at?: string | null
          resuelto_por?: string | null
          tipo?: string
          trabajo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "incidencias_trabajo_trabajo_id_fkey"
            columns: ["trabajo_id"]
            isOneToOne: false
            referencedRelation: "trabajos"
            referencedColumns: ["id"]
          },
        ]
      }
      inventario: {
        Row: {
          activo: boolean
          categoria: string
          codigo: string
          costo_unitario: number
          created_at: string
          id: string
          lote: string
          material: string
          minimo: number
          proveedor: string
          sede_id: string | null
          stock: number
          ubicacion: string
          unidad: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          categoria?: string
          codigo?: string
          costo_unitario?: number
          created_at?: string
          id?: string
          lote?: string
          material: string
          minimo?: number
          proveedor?: string
          sede_id?: string | null
          stock?: number
          ubicacion?: string
          unidad?: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          categoria?: string
          codigo?: string
          costo_unitario?: number
          created_at?: string
          id?: string
          lote?: string
          material?: string
          minimo?: number
          proveedor?: string
          sede_id?: string | null
          stock?: number
          ubicacion?: string
          unidad?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventario_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      inventario_joya_eventos: {
        Row: {
          created_at: string
          estado_anterior: string | null
          estado_nuevo: string | null
          id: string
          joya_id: string
          nota: string | null
          sede_id: string | null
          tipo: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estado_anterior?: string | null
          estado_nuevo?: string | null
          id?: string
          joya_id: string
          nota?: string | null
          sede_id?: string | null
          tipo?: string
          usuario_id?: string | null
        }
        Update: {
          created_at?: string
          estado_anterior?: string | null
          estado_nuevo?: string | null
          id?: string
          joya_id?: string
          nota?: string | null
          sede_id?: string | null
          tipo?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventario_joya_eventos_joya_id_fkey"
            columns: ["joya_id"]
            isOneToOne: false
            referencedRelation: "inventario_joyas"
            referencedColumns: ["id"]
          },
        ]
      }
      inventario_joyas: {
        Row: {
          cantidad: number
          codigo: string
          created_at: string
          estado: string
          id: string
          importacion_id: string
          ley: string
          metadata: NonNullable<Json>
          metal: string
          nombre: string
          origen: string
          peso: number | null
          piedras: string
          qr_token: string
          sede_id: string | null
          talla: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cantidad?: number
          codigo?: string
          created_at?: string
          estado?: string
          id?: string
          importacion_id?: string
          ley?: string
          metadata?: NonNullable<Json>
          metal?: string
          nombre?: string
          origen?: string
          peso?: number | null
          piedras?: string
          qr_token?: string
          sede_id?: string | null
          talla?: string
          updated_at?: string
        }
        Update: {
          cantidad?: number
          codigo?: string
          created_at?: string
          estado?: string
          id?: string
          importacion_id?: string
          ley?: string
          metadata?: NonNullable<Json>
          metal?: string
          nombre?: string
          origen?: string
          peso?: number | null
          piedras?: string
          qr_token?: string
          sede_id?: string | null
          talla?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventario_joyas_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      inventario_movimientos: {
        Row: {
          area: string
          cantidad: number
          costo_unitario: number | null
          created_at: string
          id: string
          material_id: string
          motivo: string
          orden_produccion_id: string | null
          pedido_id: string | null
          referencia_externa: string
          stock_anterior: number
          stock_posterior: number
          tipo: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          area?: string
          cantidad: number
          costo_unitario?: number | null
          created_at?: string
          id?: string
          material_id: string
          motivo?: string
          orden_produccion_id?: string | null
          pedido_id?: string | null
          referencia_externa?: string
          stock_anterior?: number
          stock_posterior?: number
          tipo?: string
          usuario_id?: string | null
        }
        Update: {
          area?: string
          cantidad?: number
          costo_unitario?: number | null
          created_at?: string
          id?: string
          material_id?: string
          motivo?: string
          orden_produccion_id?: string | null
          pedido_id?: string | null
          referencia_externa?: string
          stock_anterior?: number
          stock_posterior?: number
          tipo?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventario_movimientos_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "inventario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventario_movimientos_orden_produccion_id_fkey"
            columns: ["orden_produccion_id"]
            isOneToOne: false
            referencedRelation: "ordenes_produccion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventario_movimientos_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      material_areas: {
        Row: {
          area: string
          created_at: string
          id: string
          material_id: string
        }
        ComputedFields: never
        Insert: {
          area: string
          created_at?: string
          id?: string
          material_id: string
        }
        Update: {
          area?: string
          created_at?: string
          id?: string
          material_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_areas_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "inventario"
            referencedColumns: ["id"]
          },
        ]
      }
      mensajes_automaticos_taller: {
        Row: {
          actualizado_por: string | null
          created_at: string
          mensaje_cumpleanos: string
          participante_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actualizado_por?: string | null
          created_at?: string
          mensaje_cumpleanos?: string
          participante_id: string
          updated_at?: string
        }
        Update: {
          actualizado_por?: string | null
          created_at?: string
          mensaje_cumpleanos?: string
          participante_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensajes_automaticos_taller_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: true
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      mi_nube_compartidas: {
        Row: {
          carpeta: string
          creado_por: string
          created_at: string
          destinatario_participante_id: string
          id: string
          propietario_participante_id: string
          propietario_usuario_id: string
          revoked_at: string | null
        }
        ComputedFields: never
        Insert: {
          carpeta: string
          creado_por?: string
          created_at?: string
          destinatario_participante_id: string
          id?: string
          propietario_participante_id: string
          propietario_usuario_id: string
          revoked_at?: string | null
        }
        Update: {
          carpeta?: string
          creado_por?: string
          created_at?: string
          destinatario_participante_id?: string
          id?: string
          propietario_participante_id?: string
          propietario_usuario_id?: string
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mi_nube_compartidas_destinatario_participante_id_fkey"
            columns: ["destinatario_participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mi_nube_compartidas_propietario_participante_id_fkey"
            columns: ["propietario_participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      orden_produccion_costos: {
        Row: {
          cantidad: number
          categoria: string
          concepto: string
          costo_unitario: number
          created_at: string
          id: string
          importe: number
          moneda: string
          orden_produccion_id: string
          origen: string
          referencia_id: string | null
          unidad: string
        }
        ComputedFields: never
        Insert: {
          cantidad?: number
          categoria: string
          concepto: string
          costo_unitario?: number
          created_at?: string
          id?: string
          importe?: number
          moneda?: string
          orden_produccion_id: string
          origen?: string
          referencia_id?: string | null
          unidad?: string
        }
        Update: {
          cantidad?: number
          categoria?: string
          concepto?: string
          costo_unitario?: number
          created_at?: string
          id?: string
          importe?: number
          moneda?: string
          orden_produccion_id?: string
          origen?: string
          referencia_id?: string | null
          unidad?: string
        }
        Relationships: [
          {
            foreignKeyName: "orden_produccion_costos_orden_produccion_id_fkey"
            columns: ["orden_produccion_id"]
            isOneToOne: false
            referencedRelation: "ordenes_produccion"
            referencedColumns: ["id"]
          },
        ]
      }
      orden_produccion_entregas: {
        Row: {
          area_destino: string
          cantidad: number
          created_at: string
          entregado_por: string | null
          id: string
          material_id: string
          notas: string
          orden_produccion_id: string
          recibido_por: string | null
          unidad: string
        }
        ComputedFields: never
        Insert: {
          area_destino?: string
          cantidad: number
          created_at?: string
          entregado_por?: string | null
          id?: string
          material_id: string
          notas?: string
          orden_produccion_id: string
          recibido_por?: string | null
          unidad?: string
        }
        Update: {
          area_destino?: string
          cantidad?: number
          created_at?: string
          entregado_por?: string | null
          id?: string
          material_id?: string
          notas?: string
          orden_produccion_id?: string
          recibido_por?: string | null
          unidad?: string
        }
        Relationships: [
          {
            foreignKeyName: "orden_produccion_entregas_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "inventario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orden_produccion_entregas_orden_produccion_id_fkey"
            columns: ["orden_produccion_id"]
            isOneToOne: false
            referencedRelation: "ordenes_produccion"
            referencedColumns: ["id"]
          },
        ]
      }
      orden_produccion_resumen_costos: {
        Row: {
          calculado_at: string
          calculado_por: string | null
          costo_ajustes: number
          costo_estimado: number
          costo_externo: number
          costo_indirecto: number
          costo_mano_obra: number
          costo_materiales: number
          costo_real: number
          created_at: string
          id: string
          margen: number
          margen_porcentaje: number | null
          moneda: string
          orden_produccion_id: string
          updated_at: string
          venta: number
        }
        ComputedFields: never
        Insert: {
          calculado_at?: string
          calculado_por?: string | null
          costo_ajustes?: number
          costo_estimado?: number
          costo_externo?: number
          costo_indirecto?: number
          costo_mano_obra?: number
          costo_materiales?: number
          costo_real?: number
          created_at?: string
          id?: string
          margen?: number
          margen_porcentaje?: number | null
          moneda?: string
          orden_produccion_id: string
          updated_at?: string
          venta?: number
        }
        Update: {
          calculado_at?: string
          calculado_por?: string | null
          costo_ajustes?: number
          costo_estimado?: number
          costo_externo?: number
          costo_indirecto?: number
          costo_mano_obra?: number
          costo_materiales?: number
          costo_real?: number
          created_at?: string
          id?: string
          margen?: number
          margen_porcentaje?: number | null
          moneda?: string
          orden_produccion_id?: string
          updated_at?: string
          venta?: number
        }
        Relationships: [
          {
            foreignKeyName: "orden_produccion_resumen_costos_orden_produccion_id_fkey"
            columns: ["orden_produccion_id"]
            isOneToOne: true
            referencedRelation: "ordenes_produccion"
            referencedColumns: ["id"]
          },
        ]
      }
      ordenes_produccion: {
        Row: {
          creado_por: string | null
          created_at: string
          estado: string
          fecha_fin: string | null
          fecha_inicio: string | null
          fecha_planificada_fin: string | null
          fecha_planificada_inicio: string | null
          id: string
          notas: string
          numero: string
          pedido_id: string
          prioridad: string
          responsable_user_id: string | null
          sede_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          creado_por?: string | null
          created_at?: string
          estado?: string
          fecha_fin?: string | null
          fecha_inicio?: string | null
          fecha_planificada_fin?: string | null
          fecha_planificada_inicio?: string | null
          id?: string
          notas?: string
          numero: string
          pedido_id: string
          prioridad?: string
          responsable_user_id?: string | null
          sede_id?: string | null
          updated_at?: string
        }
        Update: {
          creado_por?: string | null
          created_at?: string
          estado?: string
          fecha_fin?: string | null
          fecha_inicio?: string | null
          fecha_planificada_fin?: string | null
          fecha_planificada_inicio?: string | null
          id?: string
          notas?: string
          numero?: string
          pedido_id?: string
          prioridad?: string
          responsable_user_id?: string | null
          sede_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ordenes_produccion_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: true
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ordenes_produccion_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      participante_cuentas: {
        Row: {
          created_at: string
          estado: string
          id: string
          participante_id: string
          relacion: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estado?: string
          id?: string
          participante_id: string
          relacion?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          estado?: string
          id?: string
          participante_id?: string
          relacion?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "participante_cuentas_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      participante_especialidades: {
        Row: {
          created_at: string
          especialidad_id: string
          id: string
          participante_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          especialidad_id: string
          id?: string
          participante_id: string
        }
        Update: {
          created_at?: string
          especialidad_id?: string
          id?: string
          participante_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "participante_especialidades_especialidad_id_fkey"
            columns: ["especialidad_id"]
            isOneToOne: false
            referencedRelation: "especialidades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "participante_especialidades_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      paypal_billing_plans: {
        Row: {
          client_key: string
          created_at: string
          environment: string
          id: string
          paypal_plan_id: string
          paypal_product_id: string
          price_id: string
          product_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_key: string
          created_at?: string
          environment?: string
          id?: string
          paypal_plan_id: string
          paypal_product_id: string
          price_id: string
          product_id: string
          updated_at?: string
        }
        Update: {
          client_key?: string
          created_at?: string
          environment?: string
          id?: string
          paypal_plan_id?: string
          paypal_product_id?: string
          price_id?: string
          product_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      pedido_archivos: {
        Row: {
          created_at: string
          es_enlace: boolean
          es_vigente_fabricacion: boolean
          grupo: string
          id: string
          nombre: string
          pedido_id: string
          poster: string
          tipo: string
          url: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          es_enlace?: boolean
          es_vigente_fabricacion?: boolean
          grupo?: string
          id?: string
          nombre?: string
          pedido_id: string
          poster?: string
          tipo?: string
          url: string
          version?: number
        }
        Update: {
          created_at?: string
          es_enlace?: boolean
          es_vigente_fabricacion?: boolean
          grupo?: string
          id?: string
          nombre?: string
          pedido_id?: string
          poster?: string
          tipo?: string
          url?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "pedido_archivos_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      pedido_comercial: {
        Row: {
          a_cuenta: number
          cotizacion_detalles: NonNullable<Json>
          created_at: string
          entregado_at: string | null
          enviado_at: string | null
          especificaciones_comerciales: NonNullable<Json>
          fecha_entregado: string | null
          fecha_envio: string | null
          fecha_listo_entrega: string | null
          guia_envio: string
          importe: number
          listo_entrega_observaciones: string
          medio_envio: string
          notas_entrega: string
          notas_envio: string
          notas_ventas: string
          packing_estado: string
          pedido_id: string
          receptor_envio: string
          saldo: number
          seguimiento_token: string
          telefono: string
          updated_at: string
          usuario_entrega: string
          usuario_envio: string
          usuario_listo_entrega: string
          ventas_actualizado_en: string | null
          ventas_actualizado_por: string
          ventas_estado: string
        }
        ComputedFields: never
        Insert: {
          a_cuenta?: number
          cotizacion_detalles?: NonNullable<Json>
          created_at?: string
          entregado_at?: string | null
          enviado_at?: string | null
          especificaciones_comerciales?: NonNullable<Json>
          fecha_entregado?: string | null
          fecha_envio?: string | null
          fecha_listo_entrega?: string | null
          guia_envio?: string
          importe?: number
          listo_entrega_observaciones?: string
          medio_envio?: string
          notas_entrega?: string
          notas_envio?: string
          notas_ventas?: string
          packing_estado?: string
          pedido_id: string
          receptor_envio?: string
          saldo?: number
          seguimiento_token?: string
          telefono?: string
          updated_at?: string
          usuario_entrega?: string
          usuario_envio?: string
          usuario_listo_entrega?: string
          ventas_actualizado_en?: string | null
          ventas_actualizado_por?: string
          ventas_estado?: string
        }
        Update: {
          a_cuenta?: number
          cotizacion_detalles?: NonNullable<Json>
          created_at?: string
          entregado_at?: string | null
          enviado_at?: string | null
          especificaciones_comerciales?: NonNullable<Json>
          fecha_entregado?: string | null
          fecha_envio?: string | null
          fecha_listo_entrega?: string | null
          guia_envio?: string
          importe?: number
          listo_entrega_observaciones?: string
          medio_envio?: string
          notas_entrega?: string
          notas_envio?: string
          notas_ventas?: string
          packing_estado?: string
          pedido_id?: string
          receptor_envio?: string
          saldo?: number
          seguimiento_token?: string
          telefono?: string
          updated_at?: string
          usuario_entrega?: string
          usuario_envio?: string
          usuario_listo_entrega?: string
          ventas_actualizado_en?: string | null
          ventas_actualizado_por?: string
          ventas_estado?: string
        }
        Relationships: [
          {
            foreignKeyName: "pedido_comercial_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: true
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      pedido_entrega_eventos: {
        Row: {
          created_at: string
          datos: NonNullable<Json>
          id: string
          pedido_id: string
          sede_id: string
          tipo: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          datos?: NonNullable<Json>
          id?: string
          pedido_id: string
          sede_id: string
          tipo: string
          usuario_id: string
        }
        Update: {
          created_at?: string
          datos?: NonNullable<Json>
          id?: string
          pedido_id?: string
          sede_id?: string
          tipo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pedido_entrega_eventos_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedido_entrega_eventos_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      pedido_materiales: {
        Row: {
          cantidad_planificada: number
          created_at: string
          id: string
          material_id: string
          notas: string
          pedido_id: string
          unidad: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cantidad_planificada: number
          created_at?: string
          id?: string
          material_id: string
          notas?: string
          pedido_id: string
          unidad?: string
          updated_at?: string
        }
        Update: {
          cantidad_planificada?: number
          created_at?: string
          id?: string
          material_id?: string
          notas?: string
          pedido_id?: string
          unidad?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pedido_materiales_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "inventario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedido_materiales_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      pedido_movimientos: {
        Row: {
          accion: string
          area_destino: string
          area_origen: string
          created_at: string
          id: string
          nota: string
          pedido_id: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          accion?: string
          area_destino: string
          area_origen?: string
          created_at?: string
          id?: string
          nota?: string
          pedido_id: string
          usuario_id?: string | null
        }
        Update: {
          accion?: string
          area_destino?: string
          area_origen?: string
          created_at?: string
          id?: string
          nota?: string
          pedido_id?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pedido_movimientos_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos: {
        Row: {
          a_cuenta: number
          area_actual: string
          area_desde: string
          cantidad_piezas: number
          cliente: string
          cliente_id: string | null
          contrato: string
          contrato_id: string | null
          corte_observaciones: string
          corte_texto: string
          corte_tipografia: string
          corte_ubicacion: string
          cotizacion_detalles: Json | null
          cotizacion_id: string | null
          created_at: string
          entrega: string
          entregado_at: string | null
          enviado_at: string | null
          especificaciones_comerciales: Json | null
          estado: string
          evidencia_entrega_url: string | null
          fecha_entrega: string | null
          fecha_entregado: string | null
          fecha_envio: string | null
          fecha_ingreso: string
          fecha_listo_entrega: string | null
          guia_envio: string
          id: string
          importe: number
          listo_entrega_observaciones: string | null
          material: string
          medio_envio: string
          notas: string
          notas_entrega: string | null
          notas_envio: string | null
          notas_ventas: string
          origen: string
          packing_estado: string
          packing_preparado_at: string | null
          packing_preparado_por: string | null
          participante_id: string | null
          peso_estimado: string
          piedras: string
          pieza: string
          proyecto_joya_id: string | null
          receptor_envio: string
          referencia: string
          ruta: string[]
          saldo: number
          sede_id: string | null
          talla: string
          telefono: string
          trabajo: string
          updated_at: string
          usuario_entrega: string | null
          usuario_envio: string | null
          usuario_listo_entrega: string | null
          ventas_actualizado_en: string | null
          ventas_actualizado_por: string | null
          ventas_estado: string
        }
        ComputedFields: never
        Insert: {
          a_cuenta?: number
          area_actual?: string
          area_desde?: string
          cantidad_piezas?: number
          cliente: string
          cliente_id?: string | null
          contrato?: string
          contrato_id?: string | null
          corte_observaciones?: string
          corte_texto?: string
          corte_tipografia?: string
          corte_ubicacion?: string
          cotizacion_detalles?: Json | null
          cotizacion_id?: string | null
          created_at?: string
          entrega?: string
          entregado_at?: string | null
          enviado_at?: string | null
          especificaciones_comerciales?: Json | null
          estado?: string
          evidencia_entrega_url?: string | null
          fecha_entrega?: string | null
          fecha_entregado?: string | null
          fecha_envio?: string | null
          fecha_ingreso?: string
          fecha_listo_entrega?: string | null
          guia_envio?: string
          id?: string
          importe?: number
          listo_entrega_observaciones?: string | null
          material: string
          medio_envio?: string
          notas?: string
          notas_entrega?: string | null
          notas_envio?: string | null
          notas_ventas?: string
          origen?: string
          packing_estado?: string
          packing_preparado_at?: string | null
          packing_preparado_por?: string | null
          participante_id?: string | null
          peso_estimado?: string
          piedras?: string
          pieza: string
          proyecto_joya_id?: string | null
          receptor_envio?: string
          referencia: string
          ruta?: string[]
          saldo?: number
          sede_id?: string | null
          talla?: string
          telefono?: string
          trabajo?: string
          updated_at?: string
          usuario_entrega?: string | null
          usuario_envio?: string | null
          usuario_listo_entrega?: string | null
          ventas_actualizado_en?: string | null
          ventas_actualizado_por?: string | null
          ventas_estado?: string
        }
        Update: {
          a_cuenta?: number
          area_actual?: string
          area_desde?: string
          cantidad_piezas?: number
          cliente?: string
          cliente_id?: string | null
          contrato?: string
          contrato_id?: string | null
          corte_observaciones?: string
          corte_texto?: string
          corte_tipografia?: string
          corte_ubicacion?: string
          cotizacion_detalles?: Json | null
          cotizacion_id?: string | null
          created_at?: string
          entrega?: string
          entregado_at?: string | null
          enviado_at?: string | null
          especificaciones_comerciales?: Json | null
          estado?: string
          evidencia_entrega_url?: string | null
          fecha_entrega?: string | null
          fecha_entregado?: string | null
          fecha_envio?: string | null
          fecha_ingreso?: string
          fecha_listo_entrega?: string | null
          guia_envio?: string
          id?: string
          importe?: number
          listo_entrega_observaciones?: string | null
          material?: string
          medio_envio?: string
          notas?: string
          notas_entrega?: string | null
          notas_envio?: string | null
          notas_ventas?: string
          origen?: string
          packing_estado?: string
          packing_preparado_at?: string | null
          packing_preparado_por?: string | null
          participante_id?: string | null
          peso_estimado?: string
          piedras?: string
          pieza?: string
          proyecto_joya_id?: string | null
          receptor_envio?: string
          referencia?: string
          ruta?: string[]
          saldo?: number
          sede_id?: string | null
          talla?: string
          telefono?: string
          trabajo?: string
          updated_at?: string
          usuario_entrega?: string | null
          usuario_envio?: string | null
          usuario_listo_entrega?: string | null
          ventas_actualizado_en?: string | null
          ventas_actualizado_por?: string | null
          ventas_estado?: string
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_cotizacion_id_fkey"
            columns: ["cotizacion_id"]
            isOneToOne: false
            referencedRelation: "cotizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_proyecto_joya_id_fkey"
            columns: ["proyecto_joya_id"]
            isOneToOne: false
            referencedRelation: "proyectos_joya"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      piezas_terminadas: {
        Row: {
          cantidad: number
          created_at: string
          estado: string
          id: string
          metal_estimado: string
          metal_real: string
          numero_pieza: string
          observaciones: string
          orden_produccion_id: string
          pedido_id: string
          peso_estimado: number | null
          peso_final: number | null
          piedras_estimadas: string
          piedras_reales: string
          registrado_por: string | null
          unidad_peso: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cantidad?: number
          created_at?: string
          estado?: string
          id?: string
          metal_estimado?: string
          metal_real?: string
          numero_pieza: string
          observaciones?: string
          orden_produccion_id: string
          pedido_id: string
          peso_estimado?: number | null
          peso_final?: number | null
          piedras_estimadas?: string
          piedras_reales?: string
          registrado_por?: string | null
          unidad_peso?: string
          updated_at?: string
        }
        Update: {
          cantidad?: number
          created_at?: string
          estado?: string
          id?: string
          metal_estimado?: string
          metal_real?: string
          numero_pieza?: string
          observaciones?: string
          orden_produccion_id?: string
          pedido_id?: string
          peso_estimado?: number | null
          peso_final?: number | null
          piedras_estimadas?: string
          piedras_reales?: string
          registrado_por?: string | null
          unidad_peso?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "piezas_terminadas_orden_produccion_id_fkey"
            columns: ["orden_produccion_id"]
            isOneToOne: false
            referencedRelation: "ordenes_produccion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "piezas_terminadas_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      plantillas_contrato: {
        Row: {
          activa: boolean
          contenido: NonNullable<Json>
          created_at: string
          id: string
          identidad_comercial_id: string
          nombre: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          contenido?: NonNullable<Json>
          created_at?: string
          id?: string
          identidad_comercial_id: string
          nombre?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          activa?: boolean
          contenido?: NonNullable<Json>
          created_at?: string
          id?: string
          identidad_comercial_id?: string
          nombre?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "plantillas_contrato_identidad_comercial_id_fkey"
            columns: ["identidad_comercial_id"]
            isOneToOne: true
            referencedRelation: "identidades_comerciales"
            referencedColumns: ["id"]
          },
        ]
      }
      procesos: {
        Row: {
          cliente: string
          created_at: string
          detalle: string
          fase: string
          id: string
          pieza: string
          progreso: number
          referencia: string
          sede_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cliente?: string
          created_at?: string
          detalle?: string
          fase: string
          id?: string
          pieza: string
          progreso?: number
          referencia: string
          sede_id?: string | null
          updated_at?: string
        }
        Update: {
          cliente?: string
          created_at?: string
          detalle?: string
          fase?: string
          id?: string
          pieza?: string
          progreso?: number
          referencia?: string
          sede_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "procesos_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      produccion_eventos: {
        Row: {
          created_at: string
          datos: NonNullable<Json>
          estado_anterior: string | null
          estado_nuevo: string | null
          id: string
          orden_produccion_id: string | null
          pedido_id: string | null
          pieza_id: string | null
          sede_id: string | null
          tipo: string
          trabajo_id: string | null
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          datos?: NonNullable<Json>
          estado_anterior?: string | null
          estado_nuevo?: string | null
          id?: string
          orden_produccion_id?: string | null
          pedido_id?: string | null
          pieza_id?: string | null
          sede_id?: string | null
          tipo: string
          trabajo_id?: string | null
          usuario_id?: string | null
        }
        Update: {
          created_at?: string
          datos?: NonNullable<Json>
          estado_anterior?: string | null
          estado_nuevo?: string | null
          id?: string
          orden_produccion_id?: string | null
          pedido_id?: string | null
          pieza_id?: string | null
          sede_id?: string | null
          tipo?: string
          trabajo_id?: string | null
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "produccion_eventos_orden_produccion_id_fkey"
            columns: ["orden_produccion_id"]
            isOneToOne: false
            referencedRelation: "ordenes_produccion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produccion_eventos_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produccion_eventos_pieza_id_fkey"
            columns: ["pieza_id"]
            isOneToOne: false
            referencedRelation: "piezas_terminadas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produccion_eventos_trabajo_id_fkey"
            columns: ["trabajo_id"]
            isOneToOne: false
            referencedRelation: "trabajos"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          acceso_desde: string | null
          acceso_hasta: string | null
          activo: boolean
          apellidos: string
          created_at: string
          dni: string
          id: string
          nombre: string
          participante_id: string | null
          sede_id: string | null
          telefono: string
          updated_at: string
          usuario: string
        }
        ComputedFields: never
        Insert: {
          acceso_desde?: string | null
          acceso_hasta?: string | null
          activo?: boolean
          apellidos?: string
          created_at?: string
          dni?: string
          id: string
          nombre?: string
          participante_id?: string | null
          sede_id?: string | null
          telefono?: string
          updated_at?: string
          usuario: string
        }
        Update: {
          acceso_desde?: string | null
          acceso_hasta?: string | null
          activo?: boolean
          apellidos?: string
          created_at?: string
          dni?: string
          id?: string
          nombre?: string
          participante_id?: string | null
          sede_id?: string | null
          telefono?: string
          updated_at?: string
          usuario?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      proyectos_joya: {
        Row: {
          cantidad_piezas: number
          cliente_id: string | null
          codigo: string
          created_at: string
          descripcion: string
          estado: string
          id: string
          ley: string | null
          metal: string | null
          nombre: string
          peso_estimado: number | null
          piedras: string | null
          talla: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad_piezas?: number
          cliente_id?: string | null
          codigo?: string
          created_at?: string
          descripcion?: string
          estado?: string
          id?: string
          ley?: string | null
          metal?: string | null
          nombre: string
          peso_estimado?: number | null
          piedras?: string | null
          talla?: string | null
        }
        Update: {
          cantidad_piezas?: number
          cliente_id?: string | null
          codigo?: string
          created_at?: string
          descripcion?: string
          estado?: string
          id?: string
          ley?: string | null
          metal?: string | null
          nombre?: string
          peso_estimado?: number | null
          piedras?: string | null
          talla?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "proyectos_joya_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_agent: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_agent?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_agent?: string
          user_id?: string
        }
        Relationships: []
      }
      sede_especialidades: {
        Row: {
          created_at: string
          especialidad_id: string
          sede_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          especialidad_id: string
          sede_id: string
        }
        Update: {
          created_at?: string
          especialidad_id?: string
          sede_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sede_especialidades_especialidad_id_fkey"
            columns: ["especialidad_id"]
            isOneToOne: false
            referencedRelation: "especialidades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sede_especialidades_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      sede_modalidades: {
        Row: {
          created_at: string
          produccion_activa: boolean
          sede_id: string
          servicios_externos_activos: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          produccion_activa?: boolean
          sede_id: string
          servicios_externos_activos?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          produccion_activa?: boolean
          sede_id?: string
          servicios_externos_activos?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      sedes: {
        Row: {
          activa: boolean
          ciudad: string
          created_at: string
          id: string
          modo: string
          nombre: string
          updated_at: string
          zona_horaria: string
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          ciudad?: string
          created_at?: string
          id?: string
          modo?: string
          nombre: string
          updated_at?: string
          zona_horaria?: string
        }
        Update: {
          activa?: boolean
          ciudad?: string
          created_at?: string
          id?: string
          modo?: string
          nombre?: string
          updated_at?: string
          zona_horaria?: string
        }
        Relationships: []
      }
      solicitudes_acceso: {
        Row: {
          ciudad: string | null
          created_at: string
          descripcion: string | null
          documento: string | null
          email: string
          empresa: string | null
          especialidades: string[]
          estado: string
          id: string
          nombre: string
          notas_owner: string | null
          revisado_at: string | null
          revisado_por: string | null
          telefono: string | null
          tipo_solicitante: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ciudad?: string | null
          created_at?: string
          descripcion?: string | null
          documento?: string | null
          email: string
          empresa?: string | null
          especialidades?: string[]
          estado?: string
          id?: string
          nombre: string
          notas_owner?: string | null
          revisado_at?: string | null
          revisado_por?: string | null
          telefono?: string | null
          tipo_solicitante: string
          updated_at?: string
        }
        Update: {
          ciudad?: string | null
          created_at?: string
          descripcion?: string | null
          documento?: string | null
          email?: string
          empresa?: string | null
          especialidades?: string[]
          estado?: string
          id?: string
          nombre?: string
          notas_owner?: string | null
          revisado_at?: string | null
          revisado_por?: string | null
          telefono?: string | null
          tipo_solicitante?: string
          updated_at?: string
        }
        Relationships: []
      }
      solicitudes_demo: {
        Row: {
          created_at: string
          email: string
          empresa: string
          estado: string
          fecha_reunion_at: string | null
          horario_preferido: string | null
          id: string
          interes: string
          nombre: string
          origen: string
          telefono: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          empresa: string
          estado?: string
          fecha_reunion_at?: string | null
          horario_preferido?: string | null
          id?: string
          interes: string
          nombre: string
          origen?: string
          telefono: string
        }
        Update: {
          created_at?: string
          email?: string
          empresa?: string
          estado?: string
          fecha_reunion_at?: string | null
          horario_preferido?: string | null
          id?: string
          interes?: string
          nombre?: string
          origen?: string
          telefono?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          id: string
          paddle_customer_id: string
          paddle_subscription_id: string
          participante_id: string | null
          price_id: string
          product_id: string
          provider: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          paddle_customer_id: string
          paddle_subscription_id: string
          participante_id?: string | null
          price_id: string
          product_id: string
          provider?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          paddle_customer_id?: string
          paddle_subscription_id?: string
          participante_id?: string | null
          price_id?: string
          product_id?: string
          provider?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tareas_taller: {
        Row: {
          banco: string
          created_at: string
          estado: string
          id: string
          responsable: string
          sede_id: string | null
          tarea: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          banco?: string
          created_at?: string
          estado?: string
          id?: string
          responsable?: string
          sede_id?: string | null
          tarea: string
          updated_at?: string
        }
        Update: {
          banco?: string
          created_at?: string
          estado?: string
          id?: string
          responsable?: string
          sede_id?: string | null
          tarea?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tareas_taller_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      tarifas_mano_obra: {
        Row: {
          activo: boolean
          area: string
          created_at: string
          id: string
          moneda: string
          notas: string
          sede_id: string | null
          tarifa_hora: number
          usuario_id: string | null
          vigente_desde: string
          vigente_hasta: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          area?: string
          created_at?: string
          id?: string
          moneda?: string
          notas?: string
          sede_id?: string | null
          tarifa_hora: number
          usuario_id?: string | null
          vigente_desde?: string
          vigente_hasta?: string | null
        }
        Update: {
          activo?: boolean
          area?: string
          created_at?: string
          id?: string
          moneda?: string
          notas?: string
          sede_id?: string | null
          tarifa_hora?: number
          usuario_id?: string | null
          vigente_desde?: string
          vigente_hasta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tarifas_mano_obra_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      tienda_insumos_productos: {
        Row: {
          categoria: string
          codigo: string | null
          created_at: string
          descripcion: string | null
          destacado: boolean
          id: string
          imagen_url: string | null
          moneda: string
          nombre: string
          orden: number
          precio: number | null
          publicado: boolean
          slug: string
          stock: number | null
          tienda_id: string
          unidad: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          categoria?: string
          codigo?: string | null
          created_at?: string
          descripcion?: string | null
          destacado?: boolean
          id?: string
          imagen_url?: string | null
          moneda?: string
          nombre: string
          orden?: number
          precio?: number | null
          publicado?: boolean
          slug: string
          stock?: number | null
          tienda_id: string
          unidad?: string
          updated_at?: string
        }
        Update: {
          categoria?: string
          codigo?: string | null
          created_at?: string
          descripcion?: string | null
          destacado?: boolean
          id?: string
          imagen_url?: string | null
          moneda?: string
          nombre?: string
          orden?: number
          precio?: number | null
          publicado?: boolean
          slug?: string
          stock?: number | null
          tienda_id?: string
          unidad?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tienda_insumos_productos_tienda_id_fkey"
            columns: ["tienda_id"]
            isOneToOne: false
            referencedRelation: "tiendas_insumos"
            referencedColumns: ["id"]
          },
        ]
      }
      tiendas_insumos: {
        Row: {
          created_at: string
          descripcion: string | null
          id: string
          moneda: string
          nombre_publico: string
          participante_id: string
          slug: string
          updated_at: string
          visible: boolean
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descripcion?: string | null
          id?: string
          moneda?: string
          nombre_publico: string
          participante_id: string
          slug: string
          updated_at?: string
          visible?: boolean
          whatsapp?: string | null
        }
        Update: {
          created_at?: string
          descripcion?: string | null
          id?: string
          moneda?: string
          nombre_publico?: string
          participante_id?: string
          slug?: string
          updated_at?: string
          visible?: boolean
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tiendas_insumos_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: true
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      trabajo_archivos: {
        Row: {
          created_at: string
          id: string
          pedido_archivo_id: string
          trabajo_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          pedido_archivo_id: string
          trabajo_id: string
        }
        Update: {
          created_at?: string
          id?: string
          pedido_archivo_id?: string
          trabajo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trabajo_archivos_pedido_archivo_id_fkey"
            columns: ["pedido_archivo_id"]
            isOneToOne: false
            referencedRelation: "pedido_archivos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trabajo_archivos_trabajo_id_fkey"
            columns: ["trabajo_id"]
            isOneToOne: false
            referencedRelation: "trabajos"
            referencedColumns: ["id"]
          },
        ]
      }
      trabajo_tiempos: {
        Row: {
          created_at: string
          fin: string | null
          id: string
          inicio: string
          motivo_pausa: string
          segundos_acumulados: number
          trabajo_id: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fin?: string | null
          id?: string
          inicio?: string
          motivo_pausa?: string
          segundos_acumulados?: number
          trabajo_id: string
          usuario_id: string
        }
        Update: {
          created_at?: string
          fin?: string | null
          id?: string
          inicio?: string
          motivo_pausa?: string
          segundos_acumulados?: number
          trabajo_id?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trabajo_tiempos_trabajo_id_fkey"
            columns: ["trabajo_id"]
            isOneToOne: false
            referencedRelation: "trabajos"
            referencedColumns: ["id"]
          },
        ]
      }
      trabajos: {
        Row: {
          area: string
          created_at: string
          descripcion: string
          especialidad_id: string | null
          estado: string
          fecha_fin: string | null
          fecha_inicio: string | null
          fecha_planificada: string | null
          id: string
          notas: string
          orden_produccion_id: string | null
          participante_id: string | null
          pedido_id: string
          prioridad: string
          responsable_user_id: string | null
          secuencia: number
          sede_id: string | null
          tipo: string
          titulo: string
          ubicacion: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area?: string
          created_at?: string
          descripcion?: string
          especialidad_id?: string | null
          estado?: string
          fecha_fin?: string | null
          fecha_inicio?: string | null
          fecha_planificada?: string | null
          id?: string
          notas?: string
          orden_produccion_id?: string | null
          participante_id?: string | null
          pedido_id: string
          prioridad?: string
          responsable_user_id?: string | null
          secuencia?: number
          sede_id?: string | null
          tipo?: string
          titulo?: string
          ubicacion?: string
          updated_at?: string
        }
        Update: {
          area?: string
          created_at?: string
          descripcion?: string
          especialidad_id?: string | null
          estado?: string
          fecha_fin?: string | null
          fecha_inicio?: string | null
          fecha_planificada?: string | null
          id?: string
          notas?: string
          orden_produccion_id?: string | null
          participante_id?: string | null
          pedido_id?: string
          prioridad?: string
          responsable_user_id?: string | null
          secuencia?: number
          sede_id?: string | null
          tipo?: string
          titulo?: string
          ubicacion?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trabajos_especialidad_id_fkey"
            columns: ["especialidad_id"]
            isOneToOne: false
            referencedRelation: "especialidades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trabajos_orden_produccion_id_fkey"
            columns: ["orden_produccion_id"]
            isOneToOne: false
            referencedRelation: "ordenes_produccion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trabajos_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "ecosistema_participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trabajos_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trabajos_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      user_areas: {
        Row: {
          area: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          area: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          area?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          participante_id: string | null
          role: Database["public"]["Enums"]["app_role"]
          sede_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          participante_id?: string | null
          role: Database["public"]["Enums"]["app_role"]
          sede_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          participante_id?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          sede_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      visor_3d_enlaces: {
        Row: {
          creado_en: string
          expira_en: string
          modelo_ruta: string | null
          modelo_url: string | null
          nombre: string
          propietario_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          creado_en?: string
          expira_en: string
          modelo_ruta?: string | null
          modelo_url?: string | null
          nombre?: string
          propietario_id: string
          token: string
        }
        Update: {
          creado_en?: string
          expira_en?: string
          modelo_ruta?: string | null
          modelo_url?: string | null
          nombre?: string
          propietario_id?: string
          token?: string
        }
        Relationships: []
      }
      visor_3d_integraciones: {
        Row: {
          activa: boolean
          actualizado_en: string
          creado_en: string
          dominios_autorizados: string[]
          id: string
          modelo_ruta: string
          nombre: string
          permitir_cambio_gema: boolean
          permitir_cambio_metal: boolean
          permitir_contacto: boolean
          permitir_cotizacion: boolean
          permitir_enlace_publico: boolean
          permitir_incrustacion: boolean
          propietario_id: string
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          actualizado_en?: string
          creado_en?: string
          dominios_autorizados?: string[]
          id?: string
          modelo_ruta: string
          nombre?: string
          permitir_cambio_gema?: boolean
          permitir_cambio_metal?: boolean
          permitir_contacto?: boolean
          permitir_cotizacion?: boolean
          permitir_enlace_publico?: boolean
          permitir_incrustacion?: boolean
          propietario_id: string
        }
        Update: {
          activa?: boolean
          actualizado_en?: string
          creado_en?: string
          dominios_autorizados?: string[]
          id?: string
          modelo_ruta?: string
          nombre?: string
          permitir_cambio_gema?: boolean
          permitir_cambio_metal?: boolean
          permitir_contacto?: boolean
          permitir_cotizacion?: boolean
          permitir_enlace_publico?: boolean
          permitir_incrustacion?: boolean
          propietario_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      agenda_actualizar_horario: {
        Args: { _fin_at: string; _horario_id: string; _inicio_at: string }
        Returns: undefined
      }
      agenda_actualizar_reserva: {
        Args: {
          _enlace_reunion?: string
          _estado: string
          _nota_administrador?: string
          _reserva_id: string
        }
        Returns: undefined
      }
      agenda_actualizar_solicitud_demo: {
        Args: { _estado: string; _solicitud_id: string }
        Returns: undefined
      }
      agenda_cancelar_reserva: {
        Args: { _reserva_id: string }
        Returns: undefined
      }
      agenda_crear_horario: {
        Args: { _fin_at: string; _inicio_at: string; _zona_horaria?: string }
        Returns: string
      }
      agenda_eliminar_horarios: {
        Args: { _horario_ids: string[] }
        Returns: {
          eliminados: number
          protegidos: number
        }[]
      }
      agenda_es_administrador: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      agenda_establecer_disponibilidad_dia: {
        Args: { _disponible: boolean; _fecha: string }
        Returns: undefined
      }
      agenda_guardar_invitacion_horario: {
        Args: {
          _descripcion: string
          _horario_id: string
          _titulo: string
          _url: string
        }
        Returns: undefined
      }
      agenda_listar_dias_disponibilidad: {
        Args: { _desde: string; _hasta: string }
        Returns: {
          disponible: boolean
          fecha: string
        }[]
      }
      agenda_listar_eventos: {
        Args: { _desde: string; _hasta: string }
        Returns: {
          descripcion: string
          fin_at: string
          id: string
          inicio_at: string
          tipo: string
          titulo: string
          todo_el_dia: boolean
        }[]
      }
      agenda_listar_horarios: {
        Args: Record<PropertyKey, never>
        Returns: {
          fin_at: string
          id: string
          inicio_at: string
          invitacion_descripcion: string
          invitacion_titulo: string
          invitacion_url: string
          zona_horaria: string
        }[]
      }
      agenda_listar_horarios_publicos: {
        Args: Record<PropertyKey, never>
        Returns: {
          fin_at: string
          id: string
          inicio_at: string
          invitacion_descripcion: string
          invitacion_titulo: string
          invitacion_url: string
          zona_horaria: string
        }[]
      }
      agenda_listar_reservas: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          descripcion: string
          enlace_reunion: string
          estado: string
          fin_at: string
          horario_id: string
          id: string
          inicio_at: string
          nota_administrador: string
          solicitante_id: string
          solicitante_nombre: string
          taller_nombre: string
          tema: string
        }[]
      }
      agenda_listar_solicitudes_demo: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          empresa: string
          estado: string
          fecha_reunion_at: string
          horario_preferido: string
          id: string
          interes: string
          nombre: string
          telefono: string
        }[]
      }
      agenda_reservar: {
        Args: { _descripcion?: string; _horario_id: string; _tema: string }
        Returns: string
      }
      agenda_solicitar_demo_publica: {
        Args: {
          _email: string
          _empresa: string
          _horario_id: string
          _horario_preferido?: string
          _interes: string
          _nombre: string
          _telefono: string
        }
        Returns: {
          fecha_reunion_at: string
          solicitud_id: string
        }[]
      }
      agenda_solicitar_demo_sin_reserva_publica: {
        Args: { _interes: string; _nombre: string; _telefono: string }
        Returns: {
          solicitud_id: string
        }[]
      }
      asignar_participante_externo_trabajo: {
        Args: { _participante_id: string; _trabajo_id: string }
        Returns: Json
      }
      asignar_responsable_trabajo: {
        Args: { _responsable_user_id: string; _trabajo_id: string }
        Returns: Json
      }
      aurum_admin_listar_premios_dominio: {
        Args: Record<PropertyKey, never>
        Returns: {
          afiliado_id: string
          codigo: string
          dominio: string
          estado: string
          observaciones: string
          premio_id: string
          referidos_validos: number
          solicitado_en: string
          tipo: string
        }[]
      }
      aurum_admin_resolver_premio_dominio: {
        Args: {
          _decision: string
          _dominio?: string
          _observaciones?: string
          _premio_id: string
        }
        Returns: undefined
      }
      aurum_afiliado_campana_dominio_progreso: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      aurum_afiliado_es_propietario: {
        Args: { _afiliado_id: string }
        Returns: boolean
      }
      aurum_afiliado_solicitar_premio_dominio: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      aurum_aprobar_prueba_comercial: {
        Args: { _nota?: string; _prueba_id: string }
        Returns: boolean
      }
      aurum_cancelar_prueba_comercial: {
        Args: { _nota?: string; _prueba_id: string }
        Returns: boolean
      }
      aurum_catalogo_estadisticas_productos: {
        Args: Record<PropertyKey, never>
        Returns: {
          participante_id: string
          productos: Json
        }[]
      }
      aurum_catalogo_registrar_evento: {
        Args: {
          _catalogo_slug: string
          _producto_slug: string
          _tipo: string
          _visitante_key: string
        }
        Returns: boolean
      }
      aurum_confirmar_pago_afiliado: {
        Args: {
          _importe_confirmado: number
          _moneda_confirmada: string
          _pago_id: string
          _referencia_externa: string
        }
        Returns: Json
      }
      aurum_contar_productos_catalogo_owner: {
        Args: { p_participante_id: string }
        Returns: number
      }
      aurum_degradar_planes_vencidos: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      aurum_directorio_enviar_valoracion: {
        Args: {
          _opinion?: string
          _puntuacion: number
          _slug: string
          _visitante_key: string
        }
        Returns: boolean
      }
      aurum_directorio_estadisticas_privadas: {
        Args: Record<PropertyKey, never>
        Returns: {
          estadisticas: Json
          participante_id: string
        }[]
      }
      aurum_directorio_metricas_publicas: {
        Args: Record<PropertyKey, never>
        Returns: {
          compartidos: number
          me_gusta: number
          participante_id: string
          valoraciones: number
          vistas: number
        }[]
      }
      aurum_directorio_registrar_evento: {
        Args: { _slug: string; _tipo: string; _visitante_key: string }
        Returns: boolean
      }
      aurum_directorio_toggle_me_gusta: {
        Args: { _slug: string; _visitante_key: string }
        Returns: boolean
      }
      aurum_emitir_actividad_comunidad: {
        Args: {
          _dedupe_key?: string
          _metadata?: Json
          _participante_id: string
          _resumen?: string
          _target_url?: string
          _tipo: string
          _titulo: string
        }
        Returns: undefined
      }
      aurum_plan_comercial_efectivo: {
        Args: { _participante_id: string }
        Returns: string
      }
      aurum_plan_comercial_efectivo_interno: {
        Args: { _participante_id: string }
        Returns: string
      }
      aurum_progreso_configurar_insignia_publica: {
        Args: { _mostrar: boolean }
        Returns: boolean
      }
      aurum_progreso_insignias_publicas: {
        Args: Record<PropertyKey, never>
        Returns: {
          nivel: number
          nombre: string
          participante_id: string
        }[]
      }
      aurum_progreso_nivel: {
        Args: { _xp: number }
        Returns: {
          nivel: number
          nombre: string
          xp_siguiente: number
        }[]
      }
      aurum_progreso_registrar_evento: {
        Args: { _codigo: string; _metadata?: Json; _referencia: string }
        Returns: boolean
      }
      aurum_progreso_resolver_validacion: {
        Args: { _aprobar: boolean; _validacion_id: string }
        Returns: boolean
      }
      aurum_rechazar_prueba_comercial: {
        Args: { _nota?: string; _prueba_id: string }
        Returns: boolean
      }
      aurum_registrar_visita_afiliado: {
        Args: { _codigo: string; _visitante_hash: string }
        Returns: string
      }
      aurum_resolver_retiro_afiliado: {
        Args: {
          _decision: string
          _observaciones?: string
          _referencia_pago?: string
          _retiro_id: string
        }
        Returns: undefined
      }
      aurum_resumen_almacenamiento_catalogo_owner: {
        Args: { p_participante_id: string }
        Returns: {
          archivos_catalogo: number
          archivos_glb: number
          bytes_catalogo: number
          bytes_glb: number
        }[]
      }
      aurum_resumen_mi_nube_owner: {
        Args: { p_participante_id: string }
        Returns: {
          bytes_compartidos: number
          bytes_propios: number
          carpetas_compartidas: number
          carpetas_propias: number
        }[]
      }
      aurum_revertir_comision_afiliado: {
        Args: { _motivo: string; _pago_id: string }
        Returns: undefined
      }
      aurum_solicitar_prueba_comercial: {
        Args: { _detalle?: string; _motivo?: string; _participante_id: string }
        Returns: string
      }
      aurum_solicitar_retiro_afiliado: {
        Args: {
          _afiliado_id: string
          _importe_pen: number
          _metodo_pago: string
          _titular_pago: string
        }
        Returns: string
      }
      aurum_try_iso_date: { Args: { p_value: string }; Returns: string }
      aurum_vincular_referido_afiliado: {
        Args: { _visitante_hash: string }
        Returns: string
      }
      aurum_whatsapp_purgar_mensajes_vencidos: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      calcular_score_directorio: {
        Args: {
          p_actividad: number
          p_perfil: number
          p_productos: number
          p_verificacion: number
        }
        Returns: {
          nivel_calculado: string
          score_total: number
        }[]
      }
      cambiar_estado_cotizacion: {
        Args: { _cotizacion_id: string; _nuevo_estado: string }
        Returns: undefined
      }
      cambiar_estado_trabajo: {
        Args: { _nuevo_estado: string; _trabajo_id: string }
        Returns: undefined
      }
      catalogo_normalizar_slug: { Args: { _value: string }; Returns: string }
      cerrar_orden_produccion: {
        Args: { _observaciones?: string; _orden_id: string }
        Returns: {
          creado_por: string | null
          created_at: string
          estado: string
          fecha_fin: string | null
          fecha_inicio: string | null
          fecha_planificada_fin: string | null
          fecha_planificada_inicio: string | null
          id: string
          notas: string
          numero: string
          pedido_id: string
          prioridad: string
          responsable_user_id: string | null
          sede_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "ordenes_produccion"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_aurum_transfer: {
        Args: { _token_hash: string }
        Returns: {
          consumed_at: string | null
          created_at: string
          expires_at: string
          file_count: number
          files: NonNullable<Json>
          id: string
          import_claimed_at: string | null
          status: string
          token_hash: string
          total_bytes: number
        }
        SetofOptions: {
          from: "*"
          to: "aurum_transfers"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      codigo_taller_cotizacion: { Args: { _sede_id: string }; Returns: string }
      consultar_joya_publica: {
        Args: { _token: string }
        Returns: {
          codigo: string
          estado: string
          id: string
          ley: string
          metal: string
          nombre: string
          peso: number
          piedras: string
          talla: string
          taller: string
        }[]
      }
      convertir_cotizacion_a_pedido: {
        Args: { _cotizacion_id: string }
        Returns: Json
      }
      convertir_cotizacion_a_pedido_contrato: {
        Args: { _cotizacion_id: string }
        Returns: Json
      }
      crear_contrato_comercial: {
        Args: {
          _cliente: string
          _cotizacion_id?: string
          _notas: string
          _origen: string
          _sede_id: string
          _telefono: string
          _total: number
        }
        Returns: Json
      }
      crear_cotizacion_comercial: {
        Args: {
          _cantidad: number
          _cliente_email: string
          _cliente_id: string
          _cliente_nombre: string
          _cliente_telefono: string
          _costo_unitario: number
          _descripcion: string
          _descuento: number
          _fecha_entrega_solicitada: string
          _fecha_vencimiento: string
          _impuestos: number
          _moneda: string
          _notas_cliente: string
          _notas_internas: string
          _precio_unitario: number
          _proyecto_joya_id: string
          _sede_id: string
        }
        Returns: string
      }
      crear_enlace_visor_3d:
        | {
            Args: { _modelo_url: string; _nombre: string; _token: string }
            Returns: string
          }
        | {
            Args: {
              _modelo_ruta: string
              _modelo_url: string
              _nombre: string
              _token: string
            }
            Returns: string
          }
      crear_version_cotizacion: {
        Args: { _cotizacion_id: string }
        Returns: string
      }
      directorio_ranking_registrar_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      enviar_intento_formacion: {
        Args: { _examen_id: string; _respuestas: Json }
        Returns: string
      }
      es_admin: { Args: { _user_id: string }; Returns: boolean }
      es_dueno_fadilab: { Args: { _user_id: string }; Returns: boolean }
      es_interno: { Args: { _user_id: string }; Returns: boolean }
      estado_regalo_navidad_aurum: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      formacion_es_docente: {
        Args: { _participante_id: string }
        Returns: boolean
      }
      formacion_esta_inscrito: {
        Args: { _curso_id: string; _user_id: string }
        Returns: boolean
      }
      get_aurum_transfer_usage_metrics: {
        Args: Record<PropertyKey, never>
        Returns: {
          available_count: number
          downloaded_count: number
          expired_count: number
          file_count: number
          last_activity: string
          total_bytes: number
          transfer_count: number
        }[]
      }
      guardar_configuracion_taller: {
        Args: {
          _especialidad_ids?: string[]
          _produccion_activa?: boolean
          _sede_id: string
          _servicios_externos_activos?: boolean
        }
        Returns: Json
      }
      guardar_detalles_cotizacion: {
        Args: { _cotizacion_id: string; _detalles: Json }
        Returns: undefined
      }
      guardar_respuestas_intento_formacion: {
        Args: {
          _intento_id: string
          _pregunta_actual?: number
          _respuestas: Json
        }
        Returns: Json
      }
      has_active_subscription: {
        Args: { check_env?: string; user_uuid: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      iniciar_intento_formacion: { Args: { _examen_id: string }; Returns: Json }
      listar_operarios_por_area: {
        Args: { _sede_id: string }
        Returns: {
          areas: string[]
          id: string
          nombre: string
        }[]
      }
      listar_participantes_servicio: {
        Args: { _area?: string }
        Returns: {
          especialidad: string
          id: string
          nombre: string
          tipo_participante: string
        }[]
      }
      listar_reclamaciones_regalo_navidad_aurum: {
        Args: Record<PropertyKey, never>
        Returns: {
          acceso_activo: boolean
          ciudad: string
          reclamado_en: string
          taller_id: string
          taller_nombre: string
        }[]
      }
      listar_respuestas_cotizacion: {
        Args: { _cotizacion_id: string }
        Returns: {
          accion: string
          comentario: string
          created_at: string
          id: string
        }[]
      }
      listar_servicios_externos_recibidos: {
        Args: Record<PropertyKey, never>
        Returns: {
          area: string
          cantidad_piezas: number
          descripcion: string
          estado: string
          fecha_fin: string
          fecha_inicio: string
          fecha_planificada: string
          id: string
          material: string
          notas: string
          origen_participante_id: string
          origen_participante_nombre: string
          pedido_id: string
          pieza: string
          prioridad: string
          referencia_pedido: string
          titulo: string
        }[]
      }
      listar_talleres_para_compartir_mi_nube: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          nombre: string
        }[]
      }
      listar_trabajos_operario: {
        Args: Record<PropertyKey, never>
        Returns: {
          area: string
          descripcion: string
          estado: string
          fecha_fin: string
          fecha_inicio: string
          fecha_planificada: string
          id: string
          notas: string
          pedido_id: string
          prioridad: string
          responsable_user_id: string
          tipo: string
          titulo: string
          ubicacion: string
        }[]
      }
      mi_participante: { Args: { _user_id: string }; Returns: string }
      mi_sede: { Args: { _user_id: string }; Returns: string }
      mover_pedido_a_area: {
        Args: { _destino: string; _motivo?: string; _pedido_id: string }
        Returns: {
          area_desde: string
          destino: string
          estado: string
          reinicia_flujo: boolean
        }[]
      }
      normaliza_area: { Args: { _area: string }; Returns: string }
      obtener_actividad_comunidad_por_slug: {
        Args: { _slug: string }
        Returns: {
          activity_type: string
          actor_name: string
          created_at: string
          created_by: string | null
          dedupe_key: string | null
          id: string
          is_public: boolean
          metadata: NonNullable<Json>
          participante_id: string | null
          summary: string | null
          target_url: string | null
          title: string
        }[]
        SetofOptions: {
          from: "*"
          to: "aurum_community_activity"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      obtener_analitica_aurum_lab: { Args: { _dias?: number }; Returns: Json }
      obtener_campana_barra_publica: { Args: { _slug: string }; Returns: Json }
      obtener_carrusel_enlaces_catalogo_publico: {
        Args: { _slug: string }
        Returns: {
          enlaces_carrusel: Json
        }[]
      }
      obtener_catalogo_publico: {
        Args: { _slug: string }
        Returns: {
          acabado: string
          aurum_render_url: string
          categoria: string
          codigo: string
          coleccion_nombre: string
          coleccion_descripcion: string
          coleccion_slug: string
          condicion_envio: string
          descripcion_producto: string
          descripcion_publica: string
          destacado: boolean
          disponibilidad: string
          ficha_tecnica_url: string
          galeria: Json
          imagen_principal_url: string
          logo_url: string
          medidas: string
          metal_principal: string
          moneda: string
          mostrar_ficha_tecnica: boolean
          mostrar_precio: boolean
          nombre: string
          nombre_publico: string
          opciones_compra: Json
          peso_gramos: number
          piedras: string
          precio_desde: number
          producto_id: string
          producto_slug: string
          slug: string
          talla: string
          tecnica: string
          tiempo_fabricacion_dias: number
          video_url: string
          whatsapp: string
        }[]
      }
      obtener_color_titulos_catalogo_publico: {
        Args: { _slug: string }
        Returns: {
          color_titulos: string
        }[]
      }
      obtener_configuracion_auri_comercial_publica: {
        Args: { _slug: string }
        Returns: {
          mensaje_bienvenida: string
          nombre_publico: string
          whatsapp: string
        }[]
      }
      obtener_configuracion_portada_publica: {
        Args: { _slug: string }
        Returns: {
          frase_portada: string
          imagenes_portada: Json
          intervalo_portada_segundos: number
        }[]
      }
      obtener_contacto_catalogo_publico: {
        Args: { _slug: string }
        Returns: Json
      }
      obtener_directorio_comunidad_publica: {
        Args: Record<PropertyKey, never>
        Returns: {
          catalogo_visible: boolean
          descripcion: string
          formacion_descripcion: string
          formacion_titulo: string
          identidad_ciudad: string
          identidad_logo: string
          identidad_nombre: string
          identidad_pais: string
          identidad_sitio_web: string
          imagen_url: string
          nombre: string
          participante_id: string
          productos_destacados: Json
          productos_publicados: number
          slug: string
          tipo: string
        }[]
      }
      obtener_directorio_comunidad_publica_ranking: {
        Args: Record<PropertyKey, never>
        Returns: {
          catalogo_visible: boolean
          descripcion: string
          formacion_descripcion: string
          formacion_titulo: string
          identidad_ciudad: string
          identidad_logo: string
          identidad_nombre: string
          identidad_pais: string
          identidad_sitio_web: string
          imagen_url: string
          nombre: string
          participante_id: string
          productos_destacados: Json
          productos_publicados: number
          ranking_diamond_position: number
          ranking_level: string
          ranking_score: number
          slug: string
          tipo: string
        }[]
      }
      obtener_directorio_ranking_desglose: {
        Args: { _participante_id: string }
        Returns: {
          actividad: number
          perfil: number
          productos: number
          total: number
          verificacion: number
        }[]
      }
      obtener_enlace_visor_3d: {
        Args: { _modelo_ruta: string; _nombre: string }
        Returns: {
          expira_en: string
          nombre: string
          token: string
        }[]
      }
      obtener_examen_formacion_alumno: {
        Args: { _examen_id: string }
        Returns: Json
      }
      obtener_examen_intento_formacion: {
        Args: { _intento_id: string }
        Returns: Json
      }
      obtener_ficha_servicio_externo: {
        Args: { _trabajo_id: string }
        Returns: Json
      }
      obtener_galeria_joyas_publica: {
        Args: Record<PropertyKey, never>
        Returns: {
          catalogo_slug: string
          categoria: string
          descripcion: string
          destacado: boolean
          galeria: Json
          imagen_principal_url: string
          moneda: string
          nombre: string
          precio_desde: number
          producto_id: string
          taller: string
        }[]
      }
      obtener_historia_catalogo_publica: {
        Args: { _slug: string }
        Returns: {
          historia_contenido: string
          historia_imagen_url: string
          historia_titulo: string
          logo_url: string
          nombre_publico: string
          slug: string
        }[]
      }
      obtener_identidad_visual_catalogo_publico: {
        Args: { _slug: string }
        Returns: {
          color_acento: string
          color_categorias: string
          color_colecciones: string
          color_fondo: string
          color_fondo_productos: string
          color_titulos: string
          plantilla_id: string
        }[]
      }
      obtener_mapa_catalogo_publico: {
        Args: { _slug: string }
        Returns: string
      }
      obtener_marketplace_archivos_publico: {
        Args: Record<PropertyKey, never>
        Returns: {
          archivo_id: string
          categoria: string
          creado_en: string
          descripcion: string
          formatos: string[]
          imagen_portada_url: string
          moneda: string
          nombre_vendedor: string
          oferta_activa: boolean
          precio: number
          precio_oferta: number
          titulo: string
        }[]
      }
      obtener_mis_compras_archivos: {
        Args: Record<PropertyKey, never>
        Returns: {
          archivo_id: string
          compra_id: string
          creado_en: string
          estado_pago: string
          formatos: string[]
          moneda: string
          nombre_archivo: string
          precio_pagado: number
          titulo: string
        }[]
      }
      obtener_modalidades_atencion_catalogo_publico: {
        Args: { _slug: string }
        Returns: Json
      }
      obtener_opciones_compra_catalogo_publico: {
        Args: { _slug: string }
        Returns: {
          opciones_compra: Json
          producto_id: string
        }[]
      }
      obtener_paleta_catalogo_publico: {
        Args: { _slug: string }
        Returns: {
          color_categorias: string
          color_colecciones: string
          color_titulos: string
        }[]
      }
      obtener_portadas_categorias_publicas: {
        Args: { _slug: string }
        Returns: {
          categoria_slug: string
          imagen_portada_url: string
        }[]
      }
      obtener_portadas_colecciones_publicas: {
        Args: { _slug: string }
        Returns: {
          coleccion_nombre: string
          coleccion_slug: string
          imagen_portada_url: string
        }[]
      }
      obtener_publicidad_formacion: {
        Args: { _slug: string }
        Returns: {
          descripcion: string
          formacion_descripcion: string
          formacion_imagen_url: string
          formacion_titulo: string
          logo_url: string
          nombre_publico: string
          slug: string
          whatsapp: string
        }[]
      }
      obtener_redes_sociales_catalogo_publico: {
        Args: { _slug: string }
        Returns: Json
      }
      obtener_texto_superior_portada_publica: {
        Args: { _slug: string }
        Returns: {
          texto_superior_portada: string
        }[]
      }
      obtener_trabajo_operativo: {
        Args: { _trabajo_id: string }
        Returns: {
          area: string
          created_at: string
          descripcion: string
          especialidad_id: string | null
          estado: string
          fecha_fin: string | null
          fecha_inicio: string | null
          fecha_planificada: string | null
          id: string
          notas: string
          orden_produccion_id: string | null
          participante_id: string | null
          pedido_id: string
          prioridad: string
          responsable_user_id: string | null
          secuencia: number
          sede_id: string | null
          tipo: string
          titulo: string
          ubicacion: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "trabajos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      owner_actualizar_verificacion_directorio: {
        Args: {
          p_estado: string
          p_observaciones?: string
          p_participante_id: string
          p_tipo_verificacion?: string
        }
        Returns: boolean
      }
      owner_listar_verificaciones_directorio: {
        Args: Record<PropertyKey, never>
        Returns: {
          ciudad: string
          estado: string
          nombre: string
          observaciones: string
          pais: string
          participante_id: string
          tipo: string
          tipo_verificacion: string
          verificado_en: string
        }[]
      }
      preparar_produccion_pedido: {
        Args: { _pedido_id: string }
        Returns: Json
      }
      provision_identidad_comercial_taller: {
        Args: { p_participante_id: string }
        Returns: undefined
      }
      recalcular_costos_orden: { Args: { _orden_id: string }; Returns: Json }
      recibir_compra: { Args: { _compra_id: string }; Returns: Json }
      reclamar_regalo_navidad_aurum: {
        Args: Record<PropertyKey, never>
        Returns: {
          comparticion_id: string
          taller_nombre: string
          ya_reclamado: boolean
        }[]
      }
      reconciliar_servicios_externos_pendientes: {
        Args: { _orden_produccion_id: string }
        Returns: Json
      }
      recuperar_respuestas_intento_formacion: {
        Args: { _intento_id: string }
        Returns: Json
      }
      registrar_entrega_material_produccion: {
        Args: {
          _area_destino: string
          _cantidad: number
          _material_id: string
          _notas?: string
          _orden_id: string
        }
        Returns: {
          area_destino: string
          cantidad: number
          created_at: string
          entregado_por: string | null
          id: string
          material_id: string
          notas: string
          orden_produccion_id: string
          recibido_por: string | null
          unidad: string
        }
        SetofOptions: {
          from: "*"
          to: "orden_produccion_entregas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      registrar_inspeccion_calidad: {
        Args: {
          _descripcion?: string
          _evidencia_url?: string
          _motivo?: string
          _orden_id: string
          _resultado: string
          _tipo?: string
        }
        Returns: {
          created_at: string
          descripcion: string
          evidencia_url: string | null
          id: string
          inspeccionado_por: string
          motivo: string
          orden_produccion_id: string
          resultado: string
          retrabajo_trabajo_id: string | null
          tipo: string
          trabajo_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "control_calidad"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      registrar_intencion_pedido_catalogo: {
        Args: { _catalogo_slug: string; _items: Json }
        Returns: string
      }
      registrar_movimiento_produccion: {
        Args: {
          _cantidad: number
          _material_id: string
          _motivo: string
          _orden_id: string
          _referencia_externa?: string
          _tipo: string
        }
        Returns: {
          area: string
          cantidad: number
          costo_unitario: number | null
          created_at: string
          id: string
          material_id: string
          motivo: string
          orden_produccion_id: string | null
          pedido_id: string | null
          referencia_externa: string
          stock_anterior: number
          stock_posterior: number
          tipo: string
          usuario_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "inventario_movimientos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      registrar_solicitud_catalogo: {
        Args: {
          _cantidad?: number
          _catalogo_slug: string
          _email?: string
          _mensaje?: string
          _nombre: string
          _producto_slug: string
          _telefono?: string
        }
        Returns: string
      }
      release_aurum_transfer: {
        Args: { _transfer_id: string }
        Returns: undefined
      }
      reparar_servicios_externos_op: {
        Args: { _orden_produccion_id: string }
        Returns: Json
      }
      resolver_enlace_visor_3d: {
        Args: { _token: string }
        Returns: {
          expira_en: string
          modelo_url: string
          nombre: string
        }[]
      }
      responder_cotizacion_cliente: {
        Args: { _accion: string; _codigo: string; _comentario?: string }
        Returns: Json
      }
      seguimiento_cotizacion: {
        Args: { _token: string }
        Returns: {
          anticipo: number
          cliente: string
          descuento: number
          detalles: Json
          especificaciones: Json
          estado: string
          fecha_emision: string
          fecha_entrega_solicitada: string
          fecha_vencimiento: string
          identidad_comercial: Json
          impuestos: number
          moneda: string
          notas_cliente: string
          numero: string
          sede: string
          subtotal: number
          total: number
          trabajo: string
          version: number
        }[]
      }
      seguimiento_cotizacion_codigo: {
        Args: { _codigo: string }
        Returns: {
          anticipo: number
          cliente: string
          descuento: number
          detalles: Json
          especificaciones: Json
          estado: string
          fecha_emision: string
          fecha_entrega_solicitada: string
          fecha_vencimiento: string
          identidad_comercial: Json
          impuestos: number
          moneda: string
          notas_cliente: string
          numero: string
          sede: string
          subtotal: number
          total: number
          trabajo: string
          version: number
        }[]
      }
      seguimiento_cotizacion_pdf_url: {
        Args: { _codigo: string }
        Returns: string
      }
      seguimiento_pedido: {
        Args: { _ref: string }
        Returns: {
          area_actual: string
          cliente: string
          estado: string
          fecha_entrega: string
          fecha_entregado: string
          fecha_envio: string
          guia_envio: string
          medio_envio: string
          receptor_envio: string
          referencia: string
          ruta: string[]
          sede: string
          trabajo: string
          ventas_estado: string
        }[]
      }
      siguiente_numero_contrato: {
        Args: { _anio: number; _sede_id: string }
        Returns: string
      }
      siguiente_numero_cotizacion: {
        Args: { _anio: number; _sede_id: string }
        Returns: string
      }
      tiene_participante: {
        Args: { _participante_id: string; _user_id: string }
        Returns: boolean
      }
      transicionar_entrega_pedido: {
        Args: { _accion: string; _datos?: Json; _pedido_id: string }
        Returns: Json
      }
      transicionar_orden_produccion: {
        Args: { _nuevo_estado: string; _orden_id: string }
        Returns: {
          creado_por: string | null
          created_at: string
          estado: string
          fecha_fin: string | null
          fecha_inicio: string | null
          fecha_planificada_fin: string | null
          fecha_planificada_inicio: string | null
          id: string
          notas: string
          numero: string
          pedido_id: string
          prioridad: string
          responsable_user_id: string | null
          sede_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "ordenes_produccion"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ve_sede: {
        Args: { _sede_id: string; _user_id: string }
        Returns: boolean
      }
      verificar_pieza_terminada: {
        Args: { _nuevo_estado: string; _pieza_id: string }
        Returns: {
          cantidad: number
          created_at: string
          estado: string
          id: string
          metal_estimado: string
          metal_real: string
          numero_pieza: string
          observaciones: string
          orden_produccion_id: string
          pedido_id: string
          peso_estimado: number | null
          peso_final: number | null
          piedras_estimadas: string
          piedras_reales: string
          registrado_por: string | null
          unidad_peso: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "piezas_terminadas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      vincular_inscripciones_formacion: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
    }
    Enums: {
      app_role: "dueno" | "gerente" | "operario" | "monitor" | "cliente"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["dueno", "gerente", "operario", "monitor", "cliente"],
    },
  },
} as const
