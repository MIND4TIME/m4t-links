-- Arquivar programas: saem da lista do admin (vão para "Arquivados") e da equipa, sem apagar nada.
-- As turmas já criadas com o programa ficam como estão (guardam os links com que foram criadas).
alter table links_programas add column if not exists arquivado_em timestamptz;
