// Historic scratch recovery counts are tied to the earlier tested revision.
// The cloud route has no independent local DUMP verifier.
export default function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 return res.status(503).json({error:'Independent isolated DUMP verifier required',releaseAuthorized:false});
}
