import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { Book } from '@semear/illustrations';
import { buttonClass, ErrorState } from '@semear/ui';
import { ApiError } from '../lib/api';

/** Erro de rota/renderização. Não exibe detalhes técnicos ao usuário. */
export function RouteError() {
  const error = useRouteError();
  const forbidden = error instanceof ApiError && error.status === 403;
  const notFound = (isRouteErrorResponse(error) && error.status === 404) || (error instanceof ApiError && error.status === 404);
  return (
    <main id="conteudo" style={{ padding: '4rem 1rem' }}>
      <ErrorState
        illustration={<Book size={120} />}
        title={forbidden ? 'Acesso não autorizado' : notFound ? 'Página não encontrada' : 'Não foi possível carregar esta página'}
        description={forbidden ? 'Seu perfil não tem permissão para este conteúdo.' : 'Tente novamente. Se o problema continuar, avise a equipe de suporte.'}
        action={
          <Link to="/" className={buttonClass('primary')}>
            Voltar ao início
          </Link>
        }
      />
    </main>
  );
}
