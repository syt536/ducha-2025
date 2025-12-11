import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';

/**
 * Validator constraint to check if end date is >= start date
 */
@ValidatorConstraint({ name: 'isDateRange', async: false })
export class IsDateRangeConstraint implements ValidatorConstraintInterface {
  validate(endDate: string, args: ValidationArguments) {
    const object = args.object as any;
    const startDate = object[args.constraints[0]];

    if (!startDate || !endDate) {
      return true; // Let other decorators handle empty values
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    return end >= start;
  }

  defaultMessage(args: ValidationArguments) {
    return `${args.property} (结束日期) 不能早于 ${args.constraints[0]} (开始日期)`;
  }
}

/**
 * Decorator to validate that a date is not before a specified field
 * Usage: @IsDateRange('startDate') on endDate field
 *
 * @param startDateField - Name of the start date field to compare against
 * @param validationOptions - Optional validation options
 * @returns Property decorator
 */
export function IsDateRange(
  startDateField: string,
  validationOptions?: ValidationOptions,
) {
  return function (target: object, propertyKey?: string | symbol) {
    registerDecorator({
      target: target.constructor,
      propertyName: propertyKey as string,
      constraints: [startDateField],
      validator: IsDateRangeConstraint,
      options: validationOptions,
    });
  };
}
