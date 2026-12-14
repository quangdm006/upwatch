import { NotFoundException, type PipeTransform } from '@nestjs/common';
import { ObjectId } from '@mikro-orm/mongodb';

/** Route ids must be valid ObjectIds; anything else cannot exist, so 404. */
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!ObjectId.isValid(value) || !/^[a-f0-9]{24}$/i.test(value)) {
      throw new NotFoundException();
    }
    return value.toLowerCase();
  }
}
