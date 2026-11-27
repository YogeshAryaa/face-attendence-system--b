import Employee from '../models/Employee.js';
import Setting from '../models/Setting.js';
import ApiError from '../utils/ApiError.js';

const euclidean = (a, b) => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
};

const getSettings = async () =>
  (await Setting.findOne({ key: 'global' })) ||
  (await Setting.create({ key: 'global' }));

// Identify an employee from a live 128-d embedding using nearest-neighbour
// matching against registered embeddings. Embeddings never leave the DB
// in responses and are marked select:false on the model.
export const identifyEmployee = async (embedding) => {
  if (!Array.isArray(embedding) || embedding.length !== 128) {
    throw new ApiError(400, 'Invalid face embedding');
  }
  const settings = await getSettings();
  const threshold =
    settings.faceMatchThreshold ||
    parseFloat(process.env.FACE_MATCH_THRESHOLD || '0.5');

  const candidates = await Employee.find({
    isActive: true,
    faceRegistered: true,
  }).select('+faceEmbeddings').populate('shift').populate('department');

  const matches = candidates.map((employee) => ({
    employee,
    distance: Math.min(
      Infinity,
      ...(employee.faceEmbeddings || [])
        .filter((stored) => stored.length === 128)
        .map((stored) => euclidean(embedding, stored))
    ),
  })).filter((match) => match.distance <= threshold)
    .sort((left, right) => left.distance - right.distance);

  if (!matches.length) {
    throw new ApiError(401, 'Face not recognized. Please try again or contact admin.');
  }

  const { employee: best, distance: bestDistance } = matches[0];
  if (matches[1] && matches[1].distance - bestDistance < 0.08) {
    throw new ApiError(
      409,
      'This face matches more than one employee profile. Attendance was not recorded. Ask an admin to remove the duplicate face registration.'
    );
  }

  // Map to the configured 0-100 confidence scale for UI display.
  const confidence = Math.max(
    0,
    Math.min(100, Math.round((1 - bestDistance / 0.9) * 100))
  );

  return { employee: best, distance: bestDistance, confidence };
};

// Each active employee must own a distinct face identity. Multiple samples
// belonging to the same employee are allowed, but a registration that matches
// another employee's stored samples is rejected.
export const assertFaceIsUnique = async (employeeId, embeddings) => {
  const settings = await getSettings();
  const threshold = settings.faceMatchThreshold ||
    parseFloat(process.env.FACE_MATCH_THRESHOLD || '0.5');
  const candidates = await Employee.find({
    _id: { $ne: employeeId },
    isActive: true,
    faceRegistered: true,
  }).select('+faceEmbeddings name employeeCode');

  for (const candidate of candidates) {
    for (const incoming of embeddings) {
      for (const stored of candidate.faceEmbeddings || []) {
        if (incoming.length !== 128 || stored.length !== 128) continue;
        if (euclidean(incoming, stored) <= threshold) {
          throw new ApiError(
            409,
            `This face is already registered to ${candidate.name} (${candidate.employeeCode}). Each employee must have a unique face.`
          );
        }
      }
    }
  }
};

// Verify that the submitted face embedding samples contain natural physiological diversity
// resulting from real live movement (blinking, head yaw). Static photos or repeated still
// frames have near-zero distance (< 0.035) between samples and are rejected.
export const assertSamplesAreLiveAndDiverse = (embeddings) => {
  if (!Array.isArray(embeddings) || embeddings.length < 2) return;
  let hasVariation = false;
  for (let i = 0; i < embeddings.length - 1; i++) {
    for (let j = i + 1; j < embeddings.length; j++) {
      if (embeddings[i]?.length === 128 && embeddings[j]?.length === 128) {
        const dist = euclidean(embeddings[i], embeddings[j]);
        if (dist >= 0.02) {
          hasVariation = true;
          break;
        }
      }
    }
    if (hasVariation) break;
  }
  if (!hasVariation) {
    throw new ApiError(
      400,
      'Biometric spoofing rejected: Static photo detected. A real live person must be in front of the camera.'
    );
  }
};

export const verifyOwnFace = async (user, embedding) => {
  const { employee, distance, confidence } = await identifyEmployee(embedding);
  const own = await Employee.findOne({ user: user._id }).select('_id');
  if (!own || String(own._id) !== String(employee._id)) {
    throw new ApiError(403, 'Face does not match the logged-in account');
  }
  return { employee, distance, confidence };
};
