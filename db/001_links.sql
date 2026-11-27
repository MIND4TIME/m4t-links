-- Links + QR das turmas (substitui o Apps Script "LINK + QR CODE GENERATOR" e a Sheet GeneratedLinks).
--
-- links_programas          → os modelos: standard (P365, CIO…) e custom. Só se editam nas Definições.
-- links_programa_linguas   → por programa e língua: formulário de assessment, de avaliação,
--                            material de apoio e o email de boas-vindas.
-- links_turmas             → cada turma criada pela equipa. O identificador (?client=) é
--                            "CLIENTE CODIGO TURMA", o mesmo formato de sempre — é por ele que as
--                            respostas do Tally chegam ao relatório e ao QUALIS.
-- Apagar uma turma nunca apaga a linha (apagado_em) e marca-a como excluída no QUALIS.

create table if not exists links_programas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,             -- entra no identificador: "CTW P365 T7 jun.25"
  nome text not null,                      -- nome por extenso (email): "Productivity 365"
  tipo text not null default 'standard' check (tipo in ('standard', 'custom')),
  ativo boolean not null default true,
  ordem int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists links_programa_linguas (
  programa_id uuid not null references links_programas(id) on delete cascade,
  lingua text not null check (lingua in ('PT', 'EN')),
  assessment_url text,                     -- link base, sem ?client= (null = programa sem assessment)
  evaluation_url text,
  material_url text,                       -- pasta de material de apoio (opcional, entra no email)
  email_assunto text,
  email_corpo text,                        -- variáveis: {programa} {data} {assessment} {material}
  updated_at timestamptz not null default now(),
  primary key (programa_id, lingua)
);

create table if not exists links_turmas (
  id uuid primary key default gen_random_uuid(),
  programa_id uuid references links_programas(id),
  programa_codigo text not null,
  lingua text not null check (lingua in ('PT', 'EN')),
  cliente text not null,
  turma text not null,                     -- "T7 jun.25"
  data_inicio date,
  ident text not null,
  assessment_url text,                     -- links completos, já com ?client=
  evaluation_url text,
  origem text not null default 'app' check (origem in ('app', 'sheet')),
  criado_em timestamptz not null default now(),
  assessment_enviado_em timestamptz,
  apagado_em timestamptz
);

create unique index if not exists links_turmas_ident_vivo_idx on links_turmas (ident) where apagado_em is null;
create index if not exists links_turmas_cliente_idx on links_turmas (cliente) where apagado_em is null;

-- Programas standard — os mesmos do Apps Script. Só entram se ainda não existirem.
insert into links_programas (codigo, nome, tipo, ordem) values
  ('P365', 'Productivity 365', 'standard', 1),
  ('COLAB365', 'Colab 365', 'standard', 2),
  ('XMAN', 'Expectations Management', 'standard', 3),
  ('CIO', 'Communication Inside Out', 'standard', 4),
  ('COACHING', 'Coaching', 'standard', 5),
  ('DC', 'Designing Conversations', 'standard', 6),
  ('TT', 'TimeTalks', 'standard', 7)
on conflict (codigo) do nothing;

with base(codigo, lingua, assessment, evaluation, material) as (values
  ('P365', 'PT', 'https://surveys.mind4time.com/productivity365/assessment', 'https://surveys.mind4time.com/formacao_avaliacao', 'https://drive.google.com/drive/folders/1pO6P-T_msKwUKxv63Af_V_GqFq4Ub0i8?usp=sharing'),
  ('P365', 'EN', 'https://surveys.mind4time.com/productivity365_en/assessment', 'https://surveys.mind4time.com/training_evaluation', 'https://drive.google.com/drive/folders/1pO6P-T_msKwUKxv63Af_V_GqFq4Ub0i8?usp=sharing'),
  ('COLAB365', 'PT', 'https://surveys.mind4time.com/colab365/assessment', 'https://surveys.mind4time.com/formacao_avaliacao', null),
  ('COLAB365', 'EN', 'https://surveys.mind4time.com/colab365_en/assessment', 'https://surveys.mind4time.com/training_evaluation', null),
  ('XMAN', 'PT', 'https://surveys.mind4time.com/expectations-management/assessment', 'https://surveys.mind4time.com/formacao_avaliacao', null),
  ('XMAN', 'EN', 'https://surveys.mind4time.com/expectations-management/assessment', 'https://surveys.mind4time.com/training_evaluation', null),
  ('CIO', 'PT', 'https://surveys.mind4time.com/communication-io_pt/assessment', 'https://surveys.mind4time.com/formacao_avaliacao', null),
  ('CIO', 'EN', 'https://surveys.mind4time.com/communication-io/assessment', 'https://surveys.mind4time.com/training_evaluation', null),
  ('COACHING', 'PT', null, 'https://surveys.mind4time.com/r/avaliacaocoaching', null),
  ('COACHING', 'EN', null, 'https://surveys.mind4time.com/r/avaliacaocoaching', null),
  ('DC', 'PT', 'https://surveys.mind4time.com/r/mRlbxd', 'https://surveys.mind4time.com/formacao_avaliacao', null),
  ('DC', 'EN', 'https://surveys.mind4time.com/r/mRlbxd', 'https://surveys.mind4time.com/training_evaluation', null),
  ('TT', 'PT', 'https://surveys.mind4time.com/timetalks/assessment', 'https://surveys.mind4time.com/formacao_avaliacao', null),
  ('TT', 'EN', 'https://surveys.mind4time.com/timetalks/assessment', 'https://surveys.mind4time.com/training_evaluation', null)
)
insert into links_programa_linguas (programa_id, lingua, assessment_url, evaluation_url, material_url, email_assunto, email_corpo)
select p.id, b.lingua, b.assessment, b.evaluation, b.material,
  case b.lingua when 'PT' then 'MIND4TIME - Bem-vindo/a ao programa {programa}!' else 'MIND4TIME - Welcome to the {programa} training program!' end,
  case b.lingua
    when 'PT' then E'Olá,\n\nDamos-lhe as Boas-Vindas ao programa {programa} que terá início no próximo dia {data}, e do qual fará parte ativa.\n\nEste email serve para preparar o curso, pelo que peço que o leia com atenção.\n\nPRÓXIMOS PASSOS\n\n1. ASSESSMENT\nEste questionário (<5 min.) irá permitir-nos ajustar os conteúdos do programa à sua realidade. Contamos com o seu contributo.\nAceder aqui: {assessment}\n\nPor favor, submeta as respostas nos próximos 3 dias úteis.\n\n{material}Até breve e votos de um ótimo programa!'
    else E'Hello and welcome!\n\nThe {programa} training program you''re enrolled in will begin on {data}.\n\nNEXT STEPS\n\n1. ASSESSMENT\nWe kindly ask you to take a brief survey (<5 min) to help us better adjust the program contents to your current context.\nYou can access the survey here: {assessment}\n\nPlease submit your answers within the next 3 business days.\n\n{material}If you have any questions in the meantime, please reach out!\n\nThank you!'
  end
from base b join links_programas p on p.codigo = b.codigo
on conflict (programa_id, lingua) do nothing;
