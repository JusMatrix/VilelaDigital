# Agency OS — Etapa 1 (Fundação): Arquitetura, Schema Relacional e Critérios de Aceite

> **Nota Lovable (`AGENTS.md`):** Este documento contém o DDL SQL e as políticas RLS para aplicação via **Lovable Cloud / Supabase** (sem criar arquivos manuais em `supabase/migrations/`).

---

## 1. Entidades Iniciais da Etapa 1

| Entidade | Finalidade |
|---|---|
| `agencies` | Cadastro da agência proprietária (nome, razão social, CNPJ, logotipo, cor primária, moeda BRL, padrão DD/MM/AAAA) |
| `departments` | Departamentos da agência (Diretoria, Comercial, Clientes, Operacional, Marketing, Financeiro, Pessoas, IA) |
| `roles` | Os 9 perfis oficiais de acesso (Proprietário, Administrador, Gestor comercial, Vendedor, Gestor de marketing, Gestor operacional, Colaborador, Financeiro, Cliente) |
| `role_permissions` | Matriz configurável de acesso por perfil × módulo/departamento (`can_view`, `can_write`, `can_manage`) |
| `users` | Usuários vinculados à agência, departamento e perfil, com unicidade de e-mail por agência e arquivamento lógico |
| `activity_logs` | Auditoria imutável de alterações em dados da agência, usuários, perfis, permissões e departamentos |

## 2. Relacionamentos

- `agencies (1) ──< (N) departments`
- `agencies (1) ──< (N) roles`
- `roles (1) ──< (N) role_permissions`
- `agencies (1) ──< (N) users`
- `roles (1) ──< (N) users`
- `departments (1) ──< (N) users`
- `agencies (1) ──< (N) activity_logs`

## 3. DDL SQL de Referência (PostgreSQL / Supabase)

```sql
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE public.agencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT 'Agency OS',
  legal_name text NOT NULL DEFAULT '',
  cnpj text,
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  logo_url text,
  primary_accent text NOT NULL DEFAULT 'orange',
  currency text NOT NULL DEFAULT 'BRL',
  date_format text NOT NULL DEFAULT 'DD/MM/YYYY',
  is_demo_mode boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  name text NOT NULL,
  head_name text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agency_id, name)
);

CREATE TABLE public.roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  code text NOT NULL CHECK (code IN (
    'proprietario','administrador','gestor_comercial','vendedor',
    'gestor_marketing','gestor_operacional','colaborador','financeiro','cliente'
  )),
  label text NOT NULL,
  description text NOT NULL DEFAULT '',
  can_write boolean NOT NULL DEFAULT false,
  can_manage_permissions boolean NOT NULL DEFAULT false,
  UNIQUE (agency_id, code)
);

CREATE TABLE public.role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id uuid NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  module_key text NOT NULL CHECK (module_key IN (
    'diretoria','comercial','clientes','operacional','marketing',
    'financeiro','pessoas','ia','administracao'
  )),
  can_view boolean NOT NULL DEFAULT true,
  UNIQUE (role_id, module_key)
);

CREATE TABLE public.agency_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  auth_user_id uuid UNIQUE,
  name text NOT NULL,
  email text NOT NULL,
  role_code text NOT NULL,
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  job_title text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo','inativo','arquivado')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agency_id, lower(email))
);

CREATE TABLE public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  actor_name text NOT NULL,
  actor_role text NOT NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  summary text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
```

## 4. Políticas RLS Base

- Habilitar `ROW LEVEL SECURITY` em todas as tabelas acima.
- Todo acesso exige `agency_id = public.current_user_agency_id()`.
- Alterações em `agencies`, `roles`, `role_permissions` e `agency_users` restritas a `role_code IN ('proprietario', 'administrador')`.
- `activity_logs` permite apenas `INSERT` e `SELECT` (imutável — sem `UPDATE` ou `DELETE`).
