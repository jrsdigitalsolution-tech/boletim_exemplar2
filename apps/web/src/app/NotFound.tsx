import { Link } from 'react-router';
import { Globe } from '@semear/illustrations';
import { buttonClass, EmptyState } from '@semear/ui';
import { useDocumentTitle } from '../lib/hooks';
import { viewTransitions } from '../lib/view-transitions';

export function NotFound() {
  useDocumentTitle('Página não encontrada');
  return (
    <EmptyState
      illustration={<Globe size={140} />}
      title="Página não encontrada"
      description="O endereço pode ter mudado ou o conteúdo não está disponível para o seu perfil."
      action={
        <Link to="/" className={buttonClass('primary')} viewTransition={viewTransitions}>
          Voltar ao início
        </Link>
      }
    />
  );
}
