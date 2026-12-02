export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.18'
  }
  public: {
    Tables: {
      coins: {
        Row: {
          active: boolean
          categories: string[]
          coin_id: string
          created_at: string
          history_loaded_at: string | null
          name: string
          symbol: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          categories?: string[]
          coin_id: string
          created_at?: string
          history_loaded_at?: string | null
          name: string
          symbol: string
        }
        Update: {
          active?: boolean
          categories?: string[]
          coin_id?: string
          created_at?: string
          history_loaded_at?: string | null
          name?: string
          symbol?: string
        }
        Relationships: []
      }
      hidden_coins: {
        Row: {
          coin_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coin_id: string
          created_at?: string
          user_id?: string
        }
        Update: {
          coin_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'hidden_coins_coin_id_fkey'
            columns: ['coin_id']
            isOneToOne: false
            referencedRelation: 'coins'
            referencedColumns: ['coin_id']
          },
        ]
      }
      portfolio_invitations: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          portfolio_id: string
          revoked_at: string | null
          role: string
          token_hash: string
          used_at: string | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          portfolio_id: string
          revoked_at?: string | null
          role: string
          token_hash: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          portfolio_id?: string
          revoked_at?: string | null
          role?: string
          token_hash?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'portfolio_invitations_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'portfolio_invitations_portfolio_id_fkey'
            columns: ['portfolio_id']
            isOneToOne: false
            referencedRelation: 'portfolios'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'portfolio_invitations_used_by_fkey'
            columns: ['used_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      portfolio_members: {
        Row: {
          portfolio_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          portfolio_id: string
          role: string
          user_id: string
        }
        Update: {
          portfolio_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'portfolio_members_portfolio_id_fkey'
            columns: ['portfolio_id']
            isOneToOne: false
            referencedRelation: 'portfolios'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'portfolio_members_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      portfolios: {
        Row: {
          archived_at: string | null
          created_at: string
          fee_rate: number
          id: string
          initial_cash: number
          kind: string
          name: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          fee_rate?: number
          id?: string
          initial_cash?: number
          kind?: string
          name: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          fee_rate?: number
          id?: string
          initial_cash?: number
          kind?: string
          name?: string
        }
        Relationships: []
      }
      price_history: {
        Row: {
          close_eur: number
          coin_id: string
          day: string
        }
        ComputedFields: never
        Insert: {
          close_eur: number
          coin_id: string
          day: string
        }
        Update: {
          close_eur?: number
          coin_id?: string
          day?: string
        }
        Relationships: [
          {
            foreignKeyName: 'price_history_coin_id_fkey'
            columns: ['coin_id']
            isOneToOne: false
            referencedRelation: 'coins'
            referencedColumns: ['coin_id']
          },
        ]
      }
      prices: {
        Row: {
          change_24h_pct: number | null
          coin_id: string
          market_cap_eur: number | null
          price_eur: number
          updated_at: string
          volume_24h_eur: number | null
        }
        ComputedFields: never
        Insert: {
          change_24h_pct?: number | null
          coin_id: string
          market_cap_eur?: number | null
          price_eur: number
          updated_at: string
          volume_24h_eur?: number | null
        }
        Update: {
          change_24h_pct?: number | null
          coin_id?: string
          market_cap_eur?: number | null
          price_eur?: number
          updated_at?: string
          volume_24h_eur?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'prices_coin_id_fkey'
            columns: ['coin_id']
            isOneToOne: true
            referencedRelation: 'coins'
            referencedColumns: ['coin_id']
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          pseudo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          pseudo: string
        }
        Update: {
          created_at?: string
          id?: string
          pseudo?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          coin_id: string
          created_at: string
          fee_eur: number
          id: number
          note: string | null
          portfolio_id: string
          price_eur: number
          quantity: number
          side: string
          total_eur: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          coin_id: string
          created_at?: string
          fee_eur: number
          id?: never
          note?: string | null
          portfolio_id: string
          price_eur: number
          quantity: number
          side: string
          total_eur: number
          user_id?: string | null
        }
        Update: {
          coin_id?: string
          created_at?: string
          fee_eur?: number
          id?: never
          note?: string | null
          portfolio_id?: string
          price_eur?: number
          quantity?: number
          side?: string
          total_eur?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'transactions_coin_id_fkey'
            columns: ['coin_id']
            isOneToOne: false
            referencedRelation: 'coins'
            referencedColumns: ['coin_id']
          },
          {
            foreignKeyName: 'transactions_portfolio_id_fkey'
            columns: ['portfolio_id']
            isOneToOne: false
            referencedRelation: 'portfolios'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'transactions_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      account_deletion_blockers: {
        Args: Record<PropertyKey, never>
        Returns: {
          member_count: number
          name: string
          portfolio_id: string
        }[]
      }
      archive_portfolio: { Args: { p_portfolio: string }; Returns: undefined }
      buy_coin: {
        Args: {
          p_coin: string
          p_eur: number
          p_note?: string
          p_portfolio: string
        }
        Returns: {
          coin_id: string
          created_at: string
          fee_eur: number
          id: number
          note: string | null
          portfolio_id: string
          price_eur: number
          quantity: number
          side: string
          total_eur: number
          user_id: string | null
        }
        SetofOptions: {
          from: '*'
          to: 'transactions'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_invitation: {
        Args: { p_days?: number; p_portfolio: string; p_role: string }
        Returns: string
      }
      create_personal_portfolio: { Args: { p_user: string }; Returns: string }
      create_shared_portfolio: { Args: { p_name: string }; Returns: string }
      delete_my_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      internal_cash: { Args: { p_portfolio: string }; Returns: number }
      internal_held: {
        Args: { p_coin: string; p_portfolio: string }
        Returns: number
      }
      join_portfolio: { Args: { p_token: string }; Returns: string }
      leave_portfolio: { Args: { p_portfolio: string }; Returns: undefined }
      list_members: {
        Args: { p_portfolio: string }
        Returns: {
          pseudo: string
          role: string
          user_id: string
        }[]
      }
      member_role: { Args: { p_portfolio: string }; Returns: string }
      my_portfolios: {
        Args: Record<PropertyKey, never>
        Returns: {
          fee_rate: number
          id: string
          initial_cash: number
          kind: string
          member_count: number
          name: string
          role: string
        }[]
      }
      portfolio_cash: { Args: { p_portfolio: string }; Returns: number }
      portfolio_positions: {
        Args: { p_portfolio: string }
        Returns: {
          avg_buy_price_eur: number
          coin_id: string
          quantity: number
        }[]
      }
      remove_member: {
        Args: { p_portfolio: string; p_user: string }
        Returns: undefined
      }
      reset_portfolio: { Args: { p_portfolio: string }; Returns: string }
      revoke_invitation: { Args: { p_invitation: string }; Returns: undefined }
      sell_coin: {
        Args: {
          p_coin: string
          p_note?: string
          p_portfolio: string
          p_quantity: number
        }
        Returns: {
          coin_id: string
          created_at: string
          fee_eur: number
          id: number
          note: string | null
          portfolio_id: string
          price_eur: number
          quantity: number
          side: string
          total_eur: number
          user_id: string | null
        }
        SetofOptions: {
          from: '*'
          to: 'transactions'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_member_role: {
        Args: { p_portfolio: string; p_role: string; p_user: string }
        Returns: undefined
      }
      shares_portfolio: { Args: { p_user: string }; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
