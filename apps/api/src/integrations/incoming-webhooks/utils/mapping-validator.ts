import { BadRequestException } from "@nestjs/common";

const pathRegex = /^[a-zA-Z0-9_.-]+$/;

export function validateFieldMapping(mapping: unknown): void {
  if (mapping === null || mapping === undefined) {
    throw new BadRequestException("Mapeamento (fieldMappingJson) é obrigatório");
  }

  if (typeof mapping !== "object" || Array.isArray(mapping)) {
    throw new BadRequestException("Mapeamento deve ser um objeto JSON válido");
  }

  const mapObj = mapping as Record<string, unknown>;

  // Check for unexpected root keys
  const validRootKeys = ["contact", "leadEvent"];
  for (const key of Object.keys(mapObj)) {
    if (!validRootKeys.includes(key)) {
      throw new BadRequestException(`Chave inesperada no mapeamento: ${key}`);
    }
  }

  // contact is mandatory
  if (!mapObj.contact || typeof mapObj.contact !== "object" || Array.isArray(mapObj.contact)) {
    throw new BadRequestException("Mapeamento deve conter a chave 'contact' como objeto");
  }

  const contact = mapObj.contact as Record<string, unknown>;

  // contact.phone is mandatory
  if (!contact.phone || typeof contact.phone !== "string" || contact.phone.trim() === "") {
    throw new BadRequestException(
      "O mapeamento de 'contact.phone' é obrigatório e deve ser uma string não vazia",
    );
  }

  // validate contact fields (must be valid dot-paths)
  const allowedContactFields = ["phone", "name", "email"];
  for (const key of Object.keys(contact)) {
    if (!allowedContactFields.includes(key)) {
      throw new BadRequestException(`Chave inesperada em 'contact': ${key}`);
    }
    const val = contact[key];
    if (val !== undefined && val !== null) {
      if (typeof val !== "string" || val.trim() === "" || !pathRegex.test(val)) {
        throw new BadRequestException(
          `O mapeamento de '${key}' em 'contact' deve ser um dot-path válido (ex: 'lead.phone')`,
        );
      }
    }
  }

  // validate leadEvent fields if present
  if (mapObj.leadEvent !== undefined && mapObj.leadEvent !== null) {
    if (typeof mapObj.leadEvent !== "object" || Array.isArray(mapObj.leadEvent)) {
      throw new BadRequestException("O mapeamento de 'leadEvent' deve ser um objeto");
    }

    const leadEvent = mapObj.leadEvent as Record<string, unknown>;
    const allowedLeadEventFields = ["eventType", "sourcePlatform", "sourceChannel"];
    for (const key of Object.keys(leadEvent)) {
      if (!allowedLeadEventFields.includes(key)) {
        throw new BadRequestException(`Chave inesperada em 'leadEvent': ${key}`);
      }
      const val = leadEvent[key];
      if (val !== undefined && val !== null) {
        if (typeof val !== "string" || val.trim() === "") {
          throw new BadRequestException(
            `O mapeamento de '${key}' em 'leadEvent' deve ser uma string não vazia`,
          );
        }
      }
    }
  }
}
