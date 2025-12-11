import { ExecutionContext, ForbiddenException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { UserRole } from '@minyisuqiu/shared'
import { RolesGuard } from './roles.guard'

const createContext = (role?: UserRole): ExecutionContext =>
  ({
    switchToHttp: () => ({
      getRequest: () => ({
        user: role ? { role } : {},
      }),
    }),
    getHandler: jest.fn(),
    getClass: jest.fn(),
  }) as unknown as ExecutionContext

describe(RolesGuard.name, () => {
  const reflector = {
    getAllAndOverride: jest.fn(),
  } as unknown as Reflector

  const guard = new RolesGuard(reflector)

  afterEach(() => {
    jest.resetAllMocks()
  })

  it('allows when no roles metadata is present', () => {
    ;(reflector.getAllAndOverride as jest.Mock).mockReturnValue(undefined)

    expect(guard.canActivate(createContext(UserRole.SYSTEM_ADMIN))).toBe(true)
  })

  it('throws when user role is missing', () => {
    ;(reflector.getAllAndOverride as jest.Mock).mockReturnValue([UserRole.SYSTEM_ADMIN])

    expect(() => guard.canActivate(createContext(undefined))).toThrow(ForbiddenException)
  })

  it('allows when user role matches required set', () => {
    ;(reflector.getAllAndOverride as jest.Mock).mockReturnValue([
      UserRole.SYSTEM_ADMIN,
      UserRole.CITY_ADMIN,
    ])

    expect(guard.canActivate(createContext(UserRole.CITY_ADMIN))).toBe(true)
  })

  it('denies when role does not match', () => {
    ;(reflector.getAllAndOverride as jest.Mock).mockReturnValue([UserRole.SYSTEM_ADMIN])

    expect(() => guard.canActivate(createContext(UserRole.DISTRICT_HANDLER))).toThrow(
      ForbiddenException,
    )
  })
})
