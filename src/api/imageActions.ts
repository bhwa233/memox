'use server'
import { createApi } from 'unsplash-js';

export const getRandomImage = async () => {
    const unsplash = createApi({
        accessKey: process.env.UNSPLASH_ACCESS_CODE!,
    });
    const { data, error } = await unsplash.GET('/photos/random', {
        params: { query: { query: 'wallpapers', orientation: 'landscape' } },
    });
    if (error || !data) throw new Error('Unable to load Unsplash wallpaper');
    return (Array.isArray(data) ? data[0] : data).urls.regular;
};
