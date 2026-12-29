export type Project = { id:string; slug:string; title:string; category:string; summary:string; description:string; challenge:string; solution:string; outcome:string; role:string; stack:string; cover:string; gallery:string; video:string; videos:string; link:string; status:string; year:string; featured:number; position:number; published:number; concept:number; updatedAt:string; };
export type Profile = { name:string; headline:string; intro:string; about:string; email:string; linkedin:string; github:string; resume:string; portrait:string; location:string; availability:boolean; };
export type Message = {id:string; name:string; email:string; service:string; budget:string; message:string; isRead:number; createdAt:string};
export type MediaFile = {id:string;name:string;type:string;size:number;url:string;createdAt:string};
export const categories = ['VR experiences','Simulations','3D & environments'];

export type ProjectVideo = {id:string; title:string; url:string};
