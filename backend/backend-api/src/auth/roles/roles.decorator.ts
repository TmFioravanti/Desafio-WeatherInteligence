import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../../users/schemas/user.schema';

export const ROLES_KEY = 'roles';

// Marca quais perfis podem acessar uma rota. Ex.: @Roles('admin')
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
