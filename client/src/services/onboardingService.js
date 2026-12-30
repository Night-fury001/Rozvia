import api, { unwrap } from '../utils/axiosInstance';

/**
 * First-run onboarding for job seekers (CLIENT) and recruiters (RECRUITER).
 * Taxonomy lookups reuse the existing /taxonomy endpoints.
 */
export const onboardingService = {
  /**
   * payload: { headline, skills: string[], preferredRoles: string[],
   *   expectedSalaryMin?, expectedSalaryMax?, noticePeriodDays?, openToRemote }
   */
  completeCandidateOnboarding: (payload) =>
    unwrap(api.post('/client/onboarding', payload)),

  /**
   * payload: { fullName, jobTitle, teamSize,
   *   company: { name, industry, size, website, description } }
   */
  completeRecruiterOnboarding: (payload) =>
    unwrap(api.post('/recruiter/onboarding', payload)),

  /** Optional resume upload — existing profile endpoint, multipart field 'resume'. */
  uploadResume: (file, onProgress) => {
    const formData = new FormData();
    formData.append('resume', file);
    return unwrap(
      api.post('/client/profile/resume', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: onProgress,
      })
    );
  },

  getSkills: () => unwrap(api.get('/taxonomy/skills')),
  getCategories: () => unwrap(api.get('/taxonomy/categories')),
  getLocations: () => unwrap(api.get('/taxonomy/locations')),
};

export default onboardingService;
