export type Credentials = {
  workspaceId: string;
  secret: string;
};

export type UserId = string;

function validUserId(userId: UserId): boolean {
  const parts = userId.split(".");

  return parts.length === 3 &&
    parts[0] === "folio" &&
    /^[0-9a-f-]{36}$/.test(parts[1]) &&
    /^[0-9a-f]{64}$/.test(parts[2]);
}

export function generateCredentials(): Credentials {
  const workspaceId = crypto.randomUUID();
  const randomBytes = crypto.getRandomValues(new Uint8Array(32));

  const secretArray = Array.from(randomBytes).map((byte) => byte.toString(16).padStart(2, "0"));
  const secret = secretArray.join("");

  return {
    workspaceId,
    secret
  };
}

export function credentialsToUserId(credentials: Credentials): UserId {
  return "folio." + credentials.workspaceId + "." + credentials.secret;
}

export function userIdToCredentials(userId: UserId): Credentials {
  if(!validUserId(userId)) {
    throw Error("Invalid user ID");
  }

  const parts = userId.split(".");

  return {
    workspaceId: parts[1],
    secret: parts[2]
  };
}
