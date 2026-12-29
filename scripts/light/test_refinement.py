"""Verify selection, byte order and adjacent receiver protection without a GPU."""
import unittest
from unittest.mock import patch
from pathlib import Path
from tempfile import TemporaryDirectory
import numpy as np
from solve import refine


class Selection(unittest.TestCase):
    def test_sparse(self):
        with TemporaryDirectory() as folder:
            root=Path(folder)
            old=np.arange(24*18,dtype='<f4').reshape(-1,18)
            old.tofile(root/'response.bin')
            pts=np.arange(9*6,dtype='<f4').reshape(-1,6)
            pts.tofile(root/'pts.bin')
            task={'samples':8192,'start':3,'count':4}
            meta=dict(totalPixels=8,vertexCount=len(pts),suns=[None]*4,
                      refinements=[dict(start=0,count=2,samples=512),task])
            command=['test','triangles','points','result','--spp','1024','--bounces','5']

            def offline(args,check):
                self.assertTrue(check)
                self.assertEqual(args[4:],['--spp','8192','--bounces','5'])
                self.assertEqual(Path(args[2]).read_bytes(),pts[3:7].tobytes())
                np.ones((4,18),dtype='<f4').tofile(args[3])

            with patch('solve.subprocess.run',side_effect=offline) as run:
                self.assertEqual(refine(root,meta,command,1024),[task])
                run.assert_called_once()
            self.assertEqual((root/'focus-1.base').read_bytes(),old[11:15].tobytes())
            old[11:15]=1
            self.assertEqual((root/'response.bin').read_bytes(),old.tobytes())
            with patch('solve.subprocess.run') as run:
                self.assertEqual(refine(root,meta,command,8192),[])
                self.assertEqual(refine(root,{},command,1024),[])
                run.assert_not_called()


if __name__=='__main__':
    unittest.main()
